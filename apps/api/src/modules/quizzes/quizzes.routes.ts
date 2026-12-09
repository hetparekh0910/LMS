import { Router } from "express";
import { z } from "zod";
import { prisma, Role } from "@lms/db";
import { authenticate, requireRole } from "../../middleware/auth";
import { asyncHandler, HttpError, validate } from "../../middleware/error";
import { ownCourse } from "../courses/ownership";
import { computeProgress } from "../learning/progress";
import { gradeQuiz } from "./grading";

export const quizRouter = Router(); // mounted at /

const questionSchema = z
  .object({
    text: z.string().min(3),
    type: z.enum(["SINGLE", "MULTI", "TRUE_FALSE"]),
    points: z.number().int().min(1).max(100).default(1),
    options: z
      .array(z.object({ text: z.string().min(1), isCorrect: z.boolean() }))
      .min(2)
      .max(8),
  })
  .superRefine((q, ctx) => {
    const correct = q.options.filter((o) => o.isCorrect).length;
    if (q.type !== "MULTI" && correct !== 1) {
      ctx.addIssue({ code: "custom", message: "SINGLE and TRUE_FALSE need exactly one correct option" });
    }
    if (q.type === "MULTI" && correct < 1) {
      ctx.addIssue({ code: "custom", message: "MULTI needs at least one correct option" });
    }
    if (q.type === "TRUE_FALSE" && q.options.length !== 2) {
      ctx.addIssue({ code: "custom", message: "TRUE_FALSE needs exactly two options" });
    }
  });

const quizSchema = z.object({
  title: z.string().min(2),
  sectionId: z.string().optional(),
  passMark: z.number().int().min(1).max(100).default(60),
  maxAttempts: z.number().int().min(1).max(20).default(3),
  required: z.boolean().default(true),
  questions: z.array(questionSchema).min(1).max(50),
});

/* ---------- Instructor: create a quiz with all its questions ---------- */
quizRouter.post(
  "/courses/:courseId/quizzes",
  authenticate,
  requireRole(Role.INSTRUCTOR),
  validate(quizSchema),
  asyncHandler(async (req, res) => {
    const { courseId } = req.params;
    await ownCourse(courseId, req.user!);
    const b = req.body as z.infer<typeof quizSchema>;

    if (b.sectionId) {
      const section = await prisma.section.findUnique({ where: { id: b.sectionId } });
      if (!section || section.courseId !== courseId) throw new HttpError(400, "Section is not in this course");
    }

    const quiz = await prisma.quiz.create({
      data: {
        courseId,
        sectionId: b.sectionId,
        title: b.title,
        passMark: b.passMark,
        maxAttempts: b.maxAttempts,
        required: b.required,
        questions: {
          create: b.questions.map((q, i) => ({
            text: q.text,
            type: q.type,
            points: q.points,
            order: i,
            options: { create: q.options },
          })),
        },
      },
      include: { questions: { include: { options: true } } },
    });
    res.status(201).json({ quiz });
  })
);

/* ---------- Read a quiz: students never see which options are correct ---------- */
quizRouter.get(
  "/quizzes/:id",
  authenticate,
  asyncHandler(async (req, res) => {
    const quiz = await prisma.quiz.findUnique({
      where: { id: req.params.id },
      include: {
        course: true,
        questions: { orderBy: { order: "asc" }, include: { options: true } },
      },
    });
    if (!quiz) throw new HttpError(404, "Quiz not found");

    const user = req.user!;
    const isOwner = quiz.course.instructorId === user.id;
    const isAdmin = user.role === Role.ADMIN;
    const enrolled = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: user.id, courseId: quiz.courseId } },
    });
    if (!isOwner && !isAdmin && !enrolled) throw new HttpError(403, "Enroll to take this quiz");

    const reveal = isOwner || isAdmin;
    res.json({
      quiz: {
        id: quiz.id,
        title: quiz.title,
        passMark: quiz.passMark,
        maxAttempts: quiz.maxAttempts,
        required: quiz.required,
        questions: quiz.questions.map((q) => ({
          id: q.id,
          text: q.text,
          type: q.type,
          points: q.points,
          options: q.options.map((o) => ({
            id: o.id,
            text: o.text,
            ...(reveal && { isCorrect: o.isCorrect }),
          })),
        })),
      },
    });
  })
);

/* ---------- Student: submit answers, graded on the server ---------- */
quizRouter.post(
  "/quizzes/:id/submit",
  authenticate,
  requireRole(Role.STUDENT),
  validate(
    z.object({
      answers: z.array(z.object({ questionId: z.string(), optionIds: z.array(z.string()) })),
    })
  ),
  asyncHandler(async (req, res) => {
    const quiz = await prisma.quiz.findUnique({
      where: { id: req.params.id },
      include: { questions: { include: { options: true } } },
    });
    if (!quiz) throw new HttpError(404, "Quiz not found");

    const enrollment = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: req.user!.id, courseId: quiz.courseId } },
    });
    if (!enrollment) throw new HttpError(403, "You are not enrolled in this course");

    const attemptsUsed = await prisma.quizAttempt.count({
      where: { enrollmentId: enrollment.id, quizId: quiz.id, submittedAt: { not: null } },
    });
    if (attemptsUsed >= quiz.maxAttempts) throw new HttpError(409, "No attempts left for this quiz");

    const answerMap = new Map<string, string[]>(
      (req.body.answers as { questionId: string; optionIds: string[] }[]).map((a) => [a.questionId, a.optionIds])
    );
    const graded = gradeQuiz(quiz.questions, answerMap);
    const passed = graded.score >= quiz.passMark;

    const attempt = await prisma.quizAttempt.create({
      data: {
        enrollmentId: enrollment.id,
        quizId: quiz.id,
        score: graded.score,
        passed,
        submittedAt: new Date(),
        answers: {
          create: graded.results.map((r) => ({
            questionId: r.questionId,
            selectedOptionIds: r.selected,
            isCorrect: r.isCorrect,
            pointsAwarded: r.pointsAwarded,
          })),
        },
      },
    });

    const progress = await computeProgress(enrollment.id);
    res.status(201).json({
      attempt: {
        id: attempt.id,
        score: graded.score,
        passed,
        passMark: quiz.passMark,
        attemptsUsed: attemptsUsed + 1,
        maxAttempts: quiz.maxAttempts,
      },
      // Only correct/incorrect per question, never the answer key
      results: graded.results.map((r) => ({
        questionId: r.questionId,
        isCorrect: r.isCorrect,
        pointsAwarded: r.pointsAwarded,
      })),
      progress: { percent: progress.percent, completed: progress.completed },
    });
  })
);