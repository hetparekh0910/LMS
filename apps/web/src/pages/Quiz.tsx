import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";

export default function Quiz() {
  const { id } = useParams();
  const [quiz, setQuiz] = useState<any>(null);
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const [result, setResult] = useState<any>(null);
  const [err, setErr] = useState("");

  useEffect(() => { api("GET", `/quizzes/${id}`).then((r) => setQuiz(r.quiz)).catch((e) => setErr(e.message)); }, [id]);

  const toggle = (q: any, optId: string) => {
    const cur = picked[q.id] ?? [];
    const next = q.type === "MULTI" ? (cur.includes(optId) ? cur.filter((x) => x !== optId) : [...cur, optId]) : [optId];
    setPicked({ ...picked, [q.id]: next });
  };

  async function submit() {
    setErr("");
    try {
      const answers = quiz.questions.map((q: any) => ({ questionId: q.id, optionIds: picked[q.id] ?? [] }));
      setResult(await api("POST", `/quizzes/${id}/submit`, { answers }));
    } catch (e: any) {
      setErr(e.message);
    }
  }

  if (err && !quiz) return <p className="error">{err}</p>;
  if (!quiz) return <p className="muted">Loading...</p>;
  const verdict = (qid: string) => result?.results.find((r: any) => r.questionId === qid)?.isCorrect;

  return (
    <>
      <h2>{quiz.title}</h2>
      <p className="muted">Pass mark {quiz.passMark}% · {quiz.maxAttempts} attempts allowed</p>
      {quiz.questions.map((q: any, i: number) => (
        <div key={q.id} className="card" style={{ marginBottom: 10 }}>
          <strong>{i + 1}. {q.text}</strong> <span className="muted">({q.points} pt{q.points > 1 ? "s" : ""}{q.type === "MULTI" ? ", select all that apply" : ""})</span>
          {q.options.map((o: any) => (
            <label key={o.id} style={{ display: "block", padding: "4px 0" }}>
              <input
                style={{ width: "auto", marginRight: 8 }}
                type={q.type === "MULTI" ? "checkbox" : "radio"}
                name={q.id}
                checked={(picked[q.id] ?? []).includes(o.id)}
                disabled={!!result}
                onChange={() => toggle(q, o.id)}
              />
              {o.text}
            </label>
          ))}
          {result && <div className={verdict(q.id) ? "ok" : "error"}>{verdict(q.id) ? "Correct" : "Incorrect"}</div>}
        </div>
      ))}
      {err && <div className="error">{err}</div>}
      {result ? (
        <div className="card">
          <h3 className={result.attempt.passed ? "ok" : "error"}>
            {result.attempt.score}% · {result.attempt.passed ? "Passed" : "Not passed"}
          </h3>
          <p className="muted">Attempt {result.attempt.attemptsUsed} of {result.attempt.maxAttempts} · Course progress {result.progress.percent}%</p>
          <div className="row">
            <button className="secondary" onClick={() => { setResult(null); setPicked({}); }}>Try again</button>
            <Link className="btn" to="/my">Back to my learning</Link>
          </div>
        </div>
      ) : (
        <button onClick={submit}>Submit answers</button>
      )}
    </>
  );
}