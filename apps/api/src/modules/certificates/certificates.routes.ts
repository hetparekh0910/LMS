import { Router } from "express";
import { prisma, Role } from "@lms/db";
import { authenticate, requireRole } from "../../middleware/auth";
import { asyncHandler, HttpError } from "../../middleware/error";
import { presignDownload } from "../../lib/s3";
import { computeProgress } from "../learning/progress";
import { issueCertificate } from "./certificate";

export const certificateRouter = Router(); // mounted at /

// Public: anyone with the code (from the QR) can check a certificate
certificateRouter.get(
  "/certificates/verify/:code",
  asyncHandler(async (req, res) => {
    const cert = await prisma.certificate.findUnique({
      where: { code: req.params.code.toUpperCase() },
      include: { enrollment: { include: { user: true, course: { include: { instructor: true } } } } },
    });
    if (!cert) throw new HttpError(404, "Certificate not found");
    res.json({
      valid: true,
      code: cert.code,
      studentName: cert.enrollment.user.name,
      courseTitle: cert.enrollment.course.title,
      instructorName: cert.enrollment.course.instructor.name,
      issuedAt: cert.issuedAt,
    });
  })
);

// Student: download the certificate for a completed course (issued if missing)
certificateRouter.get(
  "/courses/:courseId/certificate",
  authenticate,
  requireRole(Role.STUDENT),
  asyncHandler(async (req, res) => {
    const enrollment = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: req.user!.id, courseId: req.params.courseId } },
    });
    if (!enrollment) throw new HttpError(404, "You are not enrolled in this course");

    await computeProgress(enrollment.id); // refreshes completedAt
    const fresh = await prisma.enrollment.findUniqueOrThrow({ where: { id: enrollment.id } });
    if (!fresh.completedAt) throw new HttpError(409, "Finish all lessons and required quizzes first");

    const cert = await issueCertificate(enrollment.id);
    const url = await presignDownload(cert.pdfKey!, `certificate-${cert.code}.pdf`);
    res.json({ code: cert.code, url });
  })
);