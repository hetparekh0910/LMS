import { prisma } from "@lms/db";
import { issueCertificate } from "../certificates/certificate";

// Progress = (completed lessons + passed required quizzes) / (all lessons + required quizzes)
export async function computeProgress(enrollmentId: string) {
  const enrollment = await prisma.enrollment.findUniqueOrThrow({ where: { id: enrollmentId } });
  const courseId = enrollment.courseId;

  const [lessons, quizzes, lessonRows, attempts] = await Promise.all([
    prisma.lesson.findMany({ where: { section: { courseId } }, select: { id: true } }),
    prisma.quiz.findMany({
      where: { courseId },
      select: { id: true, title: true, required: true, maxAttempts: true },
    }),
    prisma.lessonProgress.findMany({ where: { enrollmentId } }),
    prisma.quizAttempt.findMany({
      where: { enrollmentId, submittedAt: { not: null } },
      select: { quizId: true, score: true, passed: true },
    }),
  ]);

  const byLesson = new Map(lessonRows.map((r) => [r.lessonId, r]));
  const lessonStates = lessons.map((l) => ({
    lessonId: l.id,
    completed: byLesson.get(l.id)?.completed ?? false,
    lastPositionSec: byLesson.get(l.id)?.lastPositionSec ?? 0,
  }));
  const lessonsDone = lessonStates.filter((l) => l.completed).length;

  const quizStates = quizzes.map((q) => {
    const mine = attempts.filter((a) => a.quizId === q.id);
    return {
      id: q.id,
      title: q.title,
      required: q.required,
      maxAttempts: q.maxAttempts,
      attemptsUsed: mine.length,
      bestScore: mine.reduce((m, a) => Math.max(m, a.score), 0),
      passed: mine.some((a) => a.passed),
    };
  });
  const required = quizStates.filter((q) => q.required);
  const quizzesPassed = required.filter((q) => q.passed).length;

  const total = lessons.length + required.length;
  const done = lessonsDone + quizzesPassed;
  const percent = total === 0 ? 0 : done === total ? 100 : Math.floor((done / total) * 100);

  let completedAt = enrollment.completedAt;
  let justCompleted = false;
    if (percent === 100 && !completedAt) {
    completedAt = new Date();
    justCompleted = true;
    await prisma.enrollment.update({ where: { id: enrollmentId }, data: { completedAt } });
    // Certificate is generated the moment the course is completed
    await issueCertificate(enrollmentId).catch((e) => console.error("[certificate] failed:", e.message));
  }

  return {
    percent,
    completed: percent === 100,
    justCompleted,
    completedAt,
    lessonsDone,
    lessonsTotal: lessons.length,
    quizzesPassed,
    quizzesRequired: required.length,
    lessons: lessonStates,
    quizzes: quizStates,
  };
}