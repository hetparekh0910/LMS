import { describe, expect, it } from "vitest";
import { gradeQuiz } from "../src/modules/quizzes/grading";

const questions = [
  { id: "q1", points: 2, options: [{ id: "a", isCorrect: true }, { id: "b", isCorrect: false }] },
  {
    id: "q2",
    points: 1,
    options: [
      { id: "c", isCorrect: true },
      { id: "d", isCorrect: true },
      { id: "e", isCorrect: false },
    ],
  },
];

const answers = (o: Record<string, string[]>) => new Map(Object.entries(o));

describe("quiz auto-grading", () => {
  it("awards full marks when everything is right", () => {
    const g = gradeQuiz(questions, answers({ q1: ["a"], q2: ["c", "d"] }));
    expect(g.earned).toBe(3);
    expect(g.score).toBe(100);
  });

  it("weights questions by points", () => {
    const g = gradeQuiz(questions, answers({ q1: ["b"], q2: ["c", "d"] }));
    expect(g.earned).toBe(1);
    expect(g.score).toBe(33);
  });

  it("gives no partial credit on multi-select", () => {
    const g = gradeQuiz(questions, answers({ q1: ["a"], q2: ["c"] }));
    expect(g.results[1].isCorrect).toBe(false);
    expect(g.score).toBe(67);
  });

  it("rejects selecting extra options on a single-choice question", () => {
    const g = gradeQuiz(questions, answers({ q1: ["a", "b"], q2: ["c", "d"] }));
    expect(g.results[0].isCorrect).toBe(false);
  });

  it("scores unanswered questions as zero", () => {
    const g = gradeQuiz(questions, answers({}));
    expect(g.score).toBe(0);
  });

  it("ignores option ids that do not belong to the question", () => {
    const g = gradeQuiz(questions, answers({ q1: ["a", "zzz"], q2: ["c", "d"] }));
    expect(g.score).toBe(100);
  });
});