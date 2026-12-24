import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import { prisma, Role } from "@lms/db";
import { config } from "./config";
import { authenticate, requireRole } from "./middleware/auth";
import { asyncHandler, errorHandler } from "./middleware/error";
import { authRouter } from "./modules/auth/auth.routes";
import { contentRouter, courseRouter } from "./modules/courses/courses.routes";
import { videoRouter } from "./modules/videos/videos.routes";
import { adminRouter } from "./modules/admin/admin.routes";
import { learningRouter } from "./modules/learning/learning.routes";
import { quizRouter } from "./modules/quizzes/quizzes.routes";
import { certificateRouter } from "./modules/certificates/certificates.routes";
import { paymentRouter, razorpayWebhook } from "./modules/payments/payments.routes";
import { instructorRouter } from "./modules/instructor/instructor.routes";
import { liveRouter, livekitWebhook } from "./modules/live/live.routes";

export const app = express();
app.set("trust proxy", 1);

app.use(helmet());
app.use(
  cors({
    origin: (origin, cb) => {
      const ok =
        !origin ||
        origin === config.WEB_URL ||
        (config.NODE_ENV !== "production" && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin));
      cb(null, ok);
    },
    credentials: true,
  })
);

// Must come BEFORE express.json so the signature is checked against the raw bytes
app.post("/payments/webhook", express.raw({ type: "application/json" }), razorpayWebhook);
app.post("/live/webhook", express.raw({ type: "application/webhook+json" }), livekitWebhook);
app.use(express.json({ limit: "1mb" }));
if (config.NODE_ENV !== "test") app.use(morgan("dev"));

app.get("/health", (_req, res) => res.json({ status: "ok" }));

app.use("/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 200 }), authRouter);

app.get(
  "/admin/users",
  authenticate,
  requireRole(Role.ADMIN),
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({
      select: { id: true, name: true, email: true, role: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
    res.json({ users });
  })
);

app.use("/courses", courseRouter);
app.use("/", contentRouter);
app.use("/", learningRouter);
app.use("/", quizRouter);
app.use("/", certificateRouter);
app.use("/", liveRouter);
app.use("/videos", videoRouter);
app.use("/admin", adminRouter);
app.use("/payments", paymentRouter);
app.use("/instructor", instructorRouter);

app.use(errorHandler);