import { randomUUID } from "crypto";
import { Request, Response, Router } from "express";
import { AccessToken, RoomServiceClient, WebhookReceiver } from "livekit-server-sdk";
import { z } from "zod";
import { LiveStatus, prisma, Role } from "@lms/db";
import { config } from "../../config";
import { AuthUser, authenticate, requireRole } from "../../middleware/auth";
import { asyncHandler, HttpError, validate } from "../../middleware/error";
import { ownCourse } from "../courses/ownership";
import { grantFor } from "./grants";

export const liveRouter = Router(); // mounted at /

function livekit() {
  const { LIVEKIT_URL: url, LIVEKIT_API_KEY: key, LIVEKIT_API_SECRET: secret } = config;
  if (!url || !key || !secret) throw new HttpError(500, "LiveKit is not configured");
  return { url, key, secret };
}

// Who may touch this class: the course owner (host), an admin, or an enrolled student
async function access(classId: string, user: AuthUser) {
  const lc = await prisma.liveClass.findUnique({ where: { id: classId }, include: { course: true } });
  if (!lc) throw new HttpError(404, "Live class not found");
  const host = lc.course.instructorId === user.id;
  if (!host && user.role !== Role.ADMIN) {
    const enrolled = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: user.id, courseId: lc.courseId } },
    });
    if (!enrolled) throw new HttpError(403, "Enroll in this course to join its live classes");
  }
  return { lc, host };
}

/* ---------- Instructor: schedule ---------- */
liveRouter.post(
  "/courses/:courseId/live",
  authenticate,
  requireRole(Role.INSTRUCTOR),
  validate(z.object({ title: z.string().min(3).max(120), scheduledAt: z.string().datetime() })),
  asyncHandler(async (req, res) => {
    await ownCourse(req.params.courseId, req.user!);
    const liveClass = await prisma.liveClass.create({
      data: {
        courseId: req.params.courseId,
        title: req.body.title,
        scheduledAt: new Date(req.body.scheduledAt),
        roomName: `live-${randomUUID()}`,
      },
    });
    res.status(201).json({ liveClass });
  })
);

/* ---------- List classes of a course ---------- */
liveRouter.get(
  "/courses/:courseId/live",
  authenticate,
  asyncHandler(async (req, res) => {
    const course = await prisma.course.findUnique({ where: { id: req.params.courseId } });
    if (!course) throw new HttpError(404, "Course not found");
    const user = req.user!;
    if (course.instructorId !== user.id && user.role !== Role.ADMIN) {
      const enrolled = await prisma.enrollment.findUnique({
        where: { userId_courseId: { userId: user.id, courseId: course.id } },
      });
      if (!enrolled) throw new HttpError(403, "Not enrolled");
    }
    const classes = await prisma.liveClass.findMany({
      where: { courseId: course.id },
      orderBy: { scheduledAt: "asc" },
      select: { id: true, title: true, scheduledAt: true, status: true },
    });
    res.json({ classes });
  })
);

/* ---------- Join token ---------- */
liveRouter.post(
  "/live/:id/token",
  authenticate,
  asyncHandler(async (req, res) => {
    const { url, key, secret } = livekit();
    const { lc, host } = await access(req.params.id, req.user!);
    if (lc.status === LiveStatus.ENDED) throw new HttpError(409, "This class has ended");
    if (!host && lc.status !== LiveStatus.LIVE) throw new HttpError(409, "The class has not started yet");

    if (host && lc.status === LiveStatus.SCHEDULED) {
      await prisma.liveClass.update({
        where: { id: lc.id },
        data: { status: LiveStatus.LIVE, startedAt: new Date() },
      });
    }

    const me = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id }, select: { name: true } });
    const at = new AccessToken(key, secret, { identity: req.user!.id, name: me.name, ttl: "4h" });
    at.addGrant(grantFor(host, lc.roomName));
    res.json({ token: await at.toJwt(), url, host, roomName: lc.roomName });
  })
);

/* ---------- Instructor: end class ---------- */
liveRouter.post(
  "/live/:id/end",
  authenticate,
  requireRole(Role.INSTRUCTOR),
  asyncHandler(async (req, res) => {
    const { lc, host } = await access(req.params.id, req.user!);
    if (!host) throw new HttpError(403, "Only the host can end the class");
    await prisma.liveClass.update({
      where: { id: lc.id },
      data: { status: LiveStatus.ENDED, endedAt: new Date() },
    });
    try {
      const { url, key, secret } = livekit();
      await new RoomServiceClient(url.replace(/^ws/, "http"), key, secret).deleteRoom(lc.roomName);
    } catch {
      /* room may already be gone */
    }
    res.json({ status: LiveStatus.ENDED });
  })
);

/* ---------- Chat history and persistence ---------- */
liveRouter.get(
  "/live/:id/messages",
  authenticate,
  asyncHandler(async (req, res) => {
    await access(req.params.id, req.user!);
    const rows = await prisma.chatMessage.findMany({
      where: { liveClassId: req.params.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { user: { select: { name: true } } },
    });
    res.json({ messages: rows.reverse() });
  })
);

liveRouter.post(
  "/live/:id/messages",
  authenticate,
  validate(z.object({ body: z.string().trim().min(1).max(500) })),
  asyncHandler(async (req, res) => {
    const { lc } = await access(req.params.id, req.user!);
    if (lc.status !== LiveStatus.LIVE) throw new HttpError(409, "Chat is only open while the class is live");
    const message = await prisma.chatMessage.create({
      data: { liveClassId: lc.id, userId: req.user!.id, body: req.body.body },
    });
    res.status(201).json({ message });
  })
);

/* ---------- LiveKit webhook (optional, needs a public URL) ---------- */
export async function livekitWebhook(req: Request, res: Response) {
  try {
    const { key, secret } = livekit();
    const event = await new WebhookReceiver(key, secret).receive(
      (req.body as Buffer).toString("utf8"),
      req.headers.authorization
    );
    const room = event.room?.name;
    if (room && event.event === "room_started") {
      await prisma.liveClass.updateMany({
        where: { roomName: room, status: LiveStatus.SCHEDULED },
        data: { status: LiveStatus.LIVE, startedAt: new Date() },
      });
    }
    if (room && event.event === "room_finished") {
      await prisma.liveClass.updateMany({
        where: { roomName: room, status: { not: LiveStatus.ENDED } },
        data: { status: LiveStatus.ENDED, endedAt: new Date() },
      });
    }
    res.json({ ok: true });
  } catch {
    res.status(400).json({ error: "Invalid webhook" });
  }
}