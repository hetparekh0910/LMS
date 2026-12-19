import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import Player from "./Player";
import LivePanel from "./LivePanel";

export default function Learn() {
  const { courseId } = useParams();
  const [course, setCourse] = useState<any>(null);
  const [progress, setProgress] = useState<any>(null);
  const [lessonId, setLessonId] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [certMsg, setCertMsg] = useState("");

  const loadProgress = useCallback(
    () => api("GET", `/courses/${courseId}/progress`).then((r) => setProgress(r.progress)),
    [courseId]
  );

  useEffect(() => {
    Promise.all([api("GET", `/courses/${courseId}`), loadProgress()])
      .then(([c]) => {
        setCourse(c.course);
        const first = c.course.sections.flatMap((s: any) => s.lessons)[0];
        if (first) setLessonId(first.id);
      })
      .catch((e) => setErr(e.message));
  }, [courseId, loadProgress]);

  async function downloadCert() {
    setCertMsg("");
    try {
      const r = await api("GET", `/courses/${courseId}/certificate`);
      setCertMsg(r.code);
      window.location.href = r.url; // S3 sends it as an attachment, so the page stays put
    } catch (e: any) {
      setCertMsg("Error: " + e.message);
    }
  }

  if (err) return <p className="error">{err}</p>;
  if (!course || !progress) return <p className="muted">Loading...</p>;

  const done = new Set(progress.lessons.filter((l: any) => l.completed).map((l: any) => l.lessonId));
  const active = course.sections.flatMap((s: any) => s.lessons).find((l: any) => l.id === lessonId);

  const save = (id: string, positionSec: number, completed = false) =>
    api("PUT", `/lessons/${id}/progress`, { positionSec, completed })
      .then(() => loadProgress())
      .catch(() => undefined);

  return (
    <>
      <h2>{course.title}</h2>
      <div className="bar"><div style={{ width: `${progress.percent}%` }} /></div>
      <p className="muted">
        {progress.percent}% complete · lessons {progress.lessonsDone}/{progress.lessonsTotal} · quizzes {progress.quizzesPassed}/{progress.quizzesRequired}
        {progress.completed && <span className="ok"> · Course completed!</span>}
      </p>
      {progress.completed && (
        <div className="row" style={{ marginBottom: 12 }}>
          <button onClick={downloadCert}>Download certificate</button>
          {certMsg && !certMsg.startsWith("Error") && <Link to={`/verify/${certMsg}`}>Verification page</Link>}
          {certMsg.startsWith("Error") && <span className="error">{certMsg}</span>}
        </div>
      )}
      <div className="layout">
        <aside>
          {course.sections.map((s: any) => (
            <div key={s.id} className="card" style={{ marginBottom: 8 }}>
              <strong>{s.title}</strong>
              {s.lessons.map((l: any) => (
                <div key={l.id} className={`lesson ${l.id === lessonId ? "active" : ""}`} onClick={() => setLessonId(l.id)}>
                  <span>{l.title}</span>
                  <span>{done.has(l.id) ? "✓" : ""}</span>
                </div>
              ))}
            </div>
          ))}
          {progress.quizzes.length > 0 && (
            <div className="card">
              <strong>Quizzes</strong>
              {progress.quizzes.map((q: any) => (
                <div key={q.id} className="lesson">
                  <Link to={`/quiz/${q.id}`}>{q.title}</Link>
                  <span className="muted">{q.passed ? "✓ passed" : `${q.attemptsUsed}/${q.maxAttempts}`}</span>
                </div>
              ))}
            </div>
          )}
        <LivePanel courseId={courseId!} host={false} />
        </aside>
        <section>
          {lessonId && active?.type === "VIDEO" ? (
            <Player
              key={lessonId}
              lessonId={lessonId}
              onProgress={(p) => save(lessonId, p)}
              onEnded={(d) => save(lessonId, d, true)}
            />
          ) : active ? (
            <div className="card">
              <p>Text lesson.</p>
              <button onClick={() => save(active.id, 0, true)}>Mark as complete</button>
            </div>
          ) : (
            <p className="muted">This course has no lessons yet.</p>
          )}
        </section>
      </div>
    </>
  );
}
