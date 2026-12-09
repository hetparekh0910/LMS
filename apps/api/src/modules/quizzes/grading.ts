export interface GradableQuestion {
  id: string;
  points: number;
  options: { id: string; isCorrect: boolean }[];
}

// A question is correct only if the selected set equals the correct set exactly.
export function gradeQuiz(questions: GradableQuestion[], answers: Map<string, string[]>) {
  let earned = 0;
  let total = 0;

  const results = questions.map((q) => {
    total += q.points;
    const valid = new Set(q.options.map((o) => o.id));
    const selected = [...new Set(answers.get(q.id) ?? [])].filter((id) => valid.has(id));
    const correct = q.options.filter((o) => o.isCorrect).map((o) => o.id);
    const isCorrect = selected.length === correct.length && correct.every((id) => selected.includes(id));
    const pointsAwarded = isCorrect ? q.points : 0;
    earned += pointsAwarded;
    return { questionId: q.id, selected, isCorrect, pointsAwarded };
  });

  const score = total === 0 ? 0 : Math.round((earned / total) * 100);
  return { earned, total, score, results };
}