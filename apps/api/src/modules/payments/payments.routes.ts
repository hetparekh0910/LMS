import { Request, Response, Router } from "express";
import { z } from "zod";
import { CourseStatus, PaymentStatus, prisma, Role } from "@lms/db";
import { config } from "../../config";
import { authenticate, requireRole } from "../../middleware/auth";
import { asyncHandler, HttpError, validate } from "../../middleware/error";
import { fulfillPayment } from "./payments.service";
import { verifySignature } from "./razorpay";

export const paymentRouter = Router(); // mounted at /payments

paymentRouter.post(
  "/order",
  authenticate,
  requireRole(Role.STUDENT),
  validate(z.object({ courseId: z.string() })),
  asyncHandler(async (req, res) => {
    if (!config.RAZORPAY_KEY_ID || !config.RAZORPAY_KEY_SECRET) throw new HttpError(500, "Razorpay is not configured");

    const course = await prisma.course.findUnique({ where: { id: req.body.courseId } });
    if (!course || course.status !== CourseStatus.PUBLISHED) throw new HttpError(404, "Course not found");
    if (course.price < 100) throw new HttpError(400, "This course cannot be purchased (free, or under ₹1)");
    const enrolled = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: req.user!.id, courseId: course.id } },
    });
    if (enrolled) throw new HttpError(409, "Already enrolled");

    // The amount comes from the database, never from the browser
    const payment = await prisma.payment.create({
      data: { userId: req.user!.id, courseId: course.id, amount: course.price, currency: course.currency },
    });

    const auth = Buffer.from(`${config.RAZORPAY_KEY_ID}:${config.RAZORPAY_KEY_SECRET}`).toString("base64");
    const r = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: course.price,
        currency: course.currency,
        receipt: payment.id,
        notes: { courseId: course.id, userId: req.user!.id },
      }),
    });
    if (!r.ok) {
      console.error("[razorpay] order failed:", r.status, await r.text());
      await prisma.payment.update({ where: { id: payment.id }, data: { status: PaymentStatus.FAILED } });
      throw new HttpError(502, "Could not create the payment order");
    }
    const order = (await r.json()) as { id: string };
    await prisma.payment.update({ where: { id: payment.id }, data: { providerOrderId: order.id } });

    res.status(201).json({
      orderId: order.id,
      amount: course.price,
      currency: course.currency,
      keyId: config.RAZORPAY_KEY_ID,
    });
  })
);

// Called by the browser after Razorpay Checkout succeeds
paymentRouter.post(
  "/verify",
  authenticate,
  requireRole(Role.STUDENT),
  validate(
    z.object({
      razorpay_order_id: z.string(),
      razorpay_payment_id: z.string(),
      razorpay_signature: z.string(),
    })
  ),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const payment = await prisma.payment.findUnique({ where: { providerOrderId: b.razorpay_order_id } });
    if (!payment || payment.userId !== req.user!.id) throw new HttpError(404, "Payment not found");
    if (!config.RAZORPAY_KEY_SECRET) throw new HttpError(500, "Razorpay is not configured");

    if (!verifySignature(`${b.razorpay_order_id}|${b.razorpay_payment_id}`, b.razorpay_signature, config.RAZORPAY_KEY_SECRET)) {
      throw new HttpError(400, "Invalid payment signature");
    }
    await fulfillPayment(b.razorpay_order_id, b.razorpay_payment_id);
    res.json({ status: "PAID", courseId: payment.courseId });
  })
);

// Razorpay -> server (needs a public URL). Safety net if the browser closes after paying.
export async function razorpayWebhook(req: Request, res: Response) {
  const secret = config.RAZORPAY_WEBHOOK_SECRET;
  const signature = String(req.headers["x-razorpay-signature"] ?? "");
  const raw = req.body as Buffer;
  if (!secret || !Buffer.isBuffer(raw) || !verifySignature(raw.toString("utf8"), signature, secret)) {
    return res.status(400).json({ error: "Invalid signature" });
  }
  try {
    const event = JSON.parse(raw.toString("utf8"));
    if (event.event === "payment.captured" || event.event === "order.paid") {
      const p = event.payload?.payment?.entity;
      if (p?.order_id && p?.id) await fulfillPayment(p.order_id, p.id);
    }
    res.json({ ok: true });
  } catch (e) {
    console.error("[webhook]", e);
    res.status(500).json({ error: "Webhook failed" });
  }
}