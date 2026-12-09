import { Router } from "express";
import { z } from "zod";
import { CourseStatus, LessonType, prisma, Role, VideoStatus } from "@lms/db";
import { authenticate, requireRole } from "../../middleware/auth";
import { asyncHandler, HttpError, validate } from "../../middleware/error";
import { signPlayback } from "../../lib/cloudfront";
import { computeProgress } from "./progress";

export const learningRouter = Router(); // mounted at /

const findEnrollment = (userId: string, courseId: string) =>
  prisma.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } } });

/* ---------- Enrollment (free courses; paid ones come with payments) ---------- */
learningRouter.post(
  "/enrollments",
  authenticate,
  requireRole(Role.STUDENT),
  validate(z.object({ courseId: z.string() })),
  asyncHandler(async (req, res) => {
    const course = await prisma.course.findUnique({ where: { id: req.body.courseId } });
    if (!course || course.status !== CourseStatus.PUBLISHED) throw new HttpError(404, "Course not found");
    if (course.price > 0) throw new HttpError(402, "This course requires payment");
    if (await findEnrollment(req.user!.id, course.id)) throw new HttpError(409, "Already enrolled");

    const enrollment = await prisma.enrollment.create({
      data: { userId: req.user!.id, courseId: course.id },
    });
    res.status(201).json({ enrollment });
  })
);

learningRouter.get(
  "/enrollments/mine",
  authenticate,
  requireRole(Role.STUDENT),
  asyncHandler(async (req, res) => {
    const rows = await prisma.enrollment.findMany({
      where: { userId: req.user!.id },
      orderBy: { enrolledAt: "desc" },
      include: {
        course: {
          select: { id: true, title: true, thumbnailKey: true, instructor: { select: { name: true } } },
        },
        certificate: { select: { code: true } },
      },
    });
    const enrollments = await Promise.all(
      rows.map(async (e) => {
        const p = await computeProgress(e.id);
        return {
          id: e.id,
          course: e.course,
          enrolledAt: e.enrolledAt,
          completedAt: e.completedAt,
          certificateCode: e.certificate?.code ?? null,
          percent: p.percent,
        };
      })
    );
    res.json({ enrollments });
  })
);

learningRouter.get(
  "/courses/:courseId/progress",
  authenticate,
  requireRole(Role.STUDENT),
  asyncHandler(async (req, res) => {
    const enrollment = await findEnrollment(req.user!.id, req.params.courseId);
    if (!enrollment) throw new HttpError(404, "You are not enrolled in this course");
    const { justCompleted, ...progress } = await computeProgress(enrollment.id);
    res.json({ progress });
  })
);

/* ---------- Secure playback ---------- */
learningRouter.get(
  "/lessons/:id/playback",
  authenticate,
  asyncHandler(async (req, res) => {
    const lesson = await prisma.lesson.findUnique({
      where: { id: req.params.id },
      include: { section: { include: { course: true } }, videoAsset: true },
    });
    if (!lesson) throw new HttpError(404, "Lesson not found");
    if (lesson.type !== LessonType.VIDEO || !lesson.videoAsset) throw new HttpError(404, "Lesson has no video");
    if (lesson.videoAsset.status !== VideoStatus.READY) throw new HttpError(409, "Video is still processing");

    const course = lesson.section.course;
    const user = req.user!;
    const enrollment = await findEnrollment(user.id, course.id);
    const allowed = user.role === Role.ADMIN || course.instructorId === user.id || !!enrollment;
    if (!allowed) throw new HttpError(403, "Enroll in this course to watch");

    const signed = signPlayback(lesson.videoAsset.id);
    let lastPositionSec = 0;
    if (enrollment) {
      const p = await prisma.lessonProgress.findUnique({
        where: { enrollmentId_lessonId: { enrollmentId: enrollment.id, lessonId: lesson.id } },
      });
      lastPositionSec = p?.lastPositionSec ?? 0;
    }
    res.json({ ...signed, lastPositionSec, durationSec: lesson.durationSec });
  })
);

/* ---------- Save position / mark complete ---------- */
learningRouter.put(
  "/lessons/:id/progress",
  authenticate,
  requireRole(Role.STUDENT),
  validate(z.object({ positionSec: z.number().int().min(0), completed: z.boolean().optional() })),
  asyncHandler(async (req, res) => {
    const lesson = await prisma.lesson.findUnique({
      where: { id: req.params.id },
      include: { section: true },
    });
    if (!lesson) throw new HttpError(404, "Lesson not found");
    const enrollment = await findEnrollment(req.user!.id, lesson.section.courseId);
    if (!enrollment) throw new HttpError(403, "You are not enrolled in this course");

    const { positionSec } = req.body;
    // Complete when told so, or at 90% watched. Never un-complete.
    const completed =
      req.body.completed === true || (lesson.durationSec > 0 && positionSec >= lesson.durationSec * 0.9);

    await prisma.lessonProgress.upsert({
      where: { enrollmentId_lessonId: { enrollmentId: enrollment.id, lessonId: lesson.id } },
      update: { lastPositionSec: positionSec, ...(completed && { completed: true }) },
      create: { enrollmentId: enrollment.id, lessonId: lesson.id, lastPositionSec: positionSec, completed },
    });

    const { justCompleted, ...progress } = await computeProgress(enrollment.id);
    res.json({ progress: { percent: progress.percent, completed: progress.completed } });
  })
);