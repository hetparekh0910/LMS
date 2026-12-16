import { PaymentStatus, prisma } from "@lms/db";
import { config } from "../../config";
import { splitRevenue } from "./razorpay";

export async function fulfillPayment(orderId: string, providerPayId: string) {
  return prisma.$transaction(
    async (tx) => {
      const p = await tx.payment.findUnique({
        where: { providerOrderId: orderId },
        include: { course: { select: { instructorId: true } } },
      });
      if (!p) return null;

      // Only one caller can flip the status to PAID, so the ledger row is written exactly once
      const claimed = await tx.payment.updateMany({
        where: { id: p.id, status: { not: PaymentStatus.PAID } },
        data: { status: PaymentStatus.PAID, providerPayId },
      });
      if (claimed.count === 0) return p;

      await tx.enrollment.upsert({
        where: { userId_courseId: { userId: p.userId, courseId: p.courseId } },
        update: { paymentId: p.id },
        create: { userId: p.userId, courseId: p.courseId, paymentId: p.id },
      });
      const { platformFee, net } = splitRevenue(p.amount, config.PLATFORM_FEE_PERCENT);
      await tx.earningLedger.create({
        data: { instructorId: p.course.instructorId, paymentId: p.id, gross: p.amount, platformFee, net },
      });
      return p;
    },
    { timeout: 20000, maxWait: 10000 }
  );
}