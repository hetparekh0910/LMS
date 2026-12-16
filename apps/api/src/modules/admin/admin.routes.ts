import { Router } from "express";
import { CourseStatus, prisma, Role } from "@lms/db";
import { authenticate, requireRole } from "../../middleware/auth";
import { asyncHandler, HttpError } from "../../middleware/error";

export const adminRouter = Router(); // mounted at /admin
adminRouter.use(authenticate, requireRole(Role.ADMIN));

adminRouter.get(
  "/courses",
  asyncHandler(async (req, res) => {
    const status = req.query.status as CourseStatus | undefined;
    const valid = status && Object.values(CourseStatus).includes(status);
    const courses = await prisma.course.findMany({
      where: valid ? { status } : {},
      orderBy: { updatedAt: "desc" },
      include: { instructor: { select: { id: true, name: true, email: true } } },
    });
    res.json({ courses });
  })
);

adminRouter.post(
  "/courses/:id/approve",
  asyncHandler(async (req, res) => {
    const course = await prisma.course.findUnique({ where: { id: req.params.id } });
    if (!course) throw new HttpError(404, "Course not found");
    if (course.status !== CourseStatus.PENDING_REVIEW) {
      throw new HttpError(409, "Only courses pending review can be approved");
    }
    const updated = await prisma.course.update({
      where: { id: course.id },
      data: { status: CourseStatus.PUBLISHED },
    });
    res.json({ course: updated });
  })
);

adminRouter.post(
  "/courses/:id/unpublish",
  asyncHandler(async (req, res) => {
    const course = await prisma.course.findUnique({ where: { id: req.params.id } });
    if (!course) throw new HttpError(404, "Course not found");
    const updated = await prisma.course.update({
      where: { id: course.id },
      data: { status: CourseStatus.UNPUBLISHED },
    });
    res.json({ course: updated });
  })
);
adminRouter.get(
  "/stats",
  asyncHandler(async (_req, res) => {
    const [ledger, users, courses, sales] = await Promise.all([
      prisma.earningLedger.aggregate({ _sum: { gross: true, platformFee: true, net: true } }),
      prisma.user.groupBy({ by: ["role"], _count: { _all: true } }),
      prisma.course.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.payment.count({ where: { status: "PAID" } }),
    ]);
    res.json({
      gross: ledger._sum.gross ?? 0,
      platformFee: ledger._sum.platformFee ?? 0,
      instructorNet: ledger._sum.net ?? 0,
      sales,
      users: Object.fromEntries(users.map((u) => [u.role, u._count._all])),
      courses: Object.fromEntries(courses.map((c) => [c.status, c._count._all])),
    });
  })
);