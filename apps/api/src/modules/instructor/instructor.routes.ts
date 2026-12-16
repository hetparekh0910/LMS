import { Router } from "express";
import { PayoutStatus, prisma, Role } from "@lms/db";
import { authenticate, requireRole } from "../../middleware/auth";
import { asyncHandler, HttpError } from "../../middleware/error";

export const instructorRouter = Router(); // mounted at /instructor
instructorRouter.use(authenticate, requireRole(Role.INSTRUCTOR));

instructorRouter.get(
  "/earnings",
  asyncHandler(async (req, res) => {
    const instructorId = req.user!.id;
    const [ledger, courses, paid, payouts] = await Promise.all([
      prisma.earningLedger.findMany({
        where: { instructorId },
        orderBy: { createdAt: "asc" },
        include: { payment: { select: { courseId: true } } },
      }),
      prisma.course.findMany({
        where: { instructorId },
        select: { id: true, title: true, _count: { select: { enrollments: true } } },
      }),
      prisma.payout.aggregate({ where: { instructorId }, _sum: { amount: true } }),
      prisma.payout.findMany({ where: { instructorId }, orderBy: { createdAt: "desc" }, take: 10 }),
    ]);

    const gross = ledger.reduce((s, r) => s + r.gross, 0);
    const platformFee = ledger.reduce((s, r) => s + r.platformFee, 0);
    const net = ledger.reduce((s, r) => s + r.net, 0);
    const paidOut = paid._sum.amount ?? 0;

    // last 30 days, zero-filled
    const daily = new Map<string, number>();
    for (let i = 29; i >= 0; i--) daily.set(new Date(Date.now() - i * 86400000).toISOString().slice(0, 10), 0);
    const perCourse = new Map<string, { net: number; sales: number }>();
    for (const row of ledger) {
      const day = row.createdAt.toISOString().slice(0, 10);
      if (daily.has(day)) daily.set(day, daily.get(day)! + row.net);
      const c = perCourse.get(row.payment.courseId) ?? { net: 0, sales: 0 };
      perCourse.set(row.payment.courseId, { net: c.net + row.net, sales: c.sales + 1 });
    }

    res.json({
      totals: {
        gross,
        platformFee,
        net,
        paidOut,
        available: net - paidOut,
        sales: ledger.length,
        students: courses.reduce((s, c) => s + c._count.enrollments, 0),
      },
      daily: [...daily].map(([date, net]) => ({ date, net })),
      byCourse: courses.map((c) => ({
        id: c.id,
        title: c.title,
        enrollments: c._count.enrollments,
        sales: perCourse.get(c.id)?.sales ?? 0,
        net: perCourse.get(c.id)?.net ?? 0,
      })),
      payouts,
    });
  })
);

// Simulated payout of the whole available balance (test mode)
instructorRouter.post(
  "/payouts",
  asyncHandler(async (req, res) => {
    const instructorId = req.user!.id;
    const [earned, paid] = await Promise.all([
      prisma.earningLedger.aggregate({ where: { instructorId }, _sum: { net: true } }),
      prisma.payout.aggregate({ where: { instructorId }, _sum: { amount: true } }),
    ]);
    const available = (earned._sum.net ?? 0) - (paid._sum.amount ?? 0);
    if (available <= 0) throw new HttpError(400, "Nothing to withdraw");
    const payout = await prisma.payout.create({
      data: { instructorId, amount: available, status: PayoutStatus.PAID },
    });
    res.status(201).json({ payout });
  })
);