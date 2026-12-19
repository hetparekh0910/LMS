import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

export default function LivePanel({ courseId, host }: { courseId: string; host: boolean }) {
  const [items, setItems] = useState<any[]>([]);
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState("");
  const [err, setErr] = useState("");

  const load = () =>
    api("GET", `/courses/${courseId}/live`).then((r) => setItems(r.classes)).catch(() => undefined);

  useEffect(() => {
    load();
    const t = setInterval(load, 15000); // students see "Join now" appear
    return () => clearInterval(t);
  }, [courseId]);

  async function schedule(e: FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      await api("POST", `/courses/${courseId}/live`, {
        title,
        scheduledAt: new Date(when || Date.now()).toISOString(),
      });
      setTitle("");
      setWhen("");
      load();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <h3>Live classes</h3>
      {items.length === 0 && <p className="muted">No live classes scheduled.</p>}
      {items.map((c) => (
        <div key={c.id} className="row" style={{ justifyContent: "space-between", padding: "4px 0" }}>
          <div>
            <strong>{c.title}</strong>
            <div className="muted">{new Date(c.scheduledAt).toLocaleString("en-IN")} · {c.status}</div>
          </div>
          {c.status === "ENDED" ? (
            <span className="muted">Ended</span>
          ) : host ? (
            <Link className="btn" to={`/live/${c.id}`}>{c.status === "LIVE" ? "Rejoin" : "Start"}</Link>
          ) : c.status === "LIVE" ? (
            <Link className="btn" to={`/live/${c.id}`}>Join now</Link>
          ) : (
            <span className="muted">Not started</span>
          )}
        </div>
      ))}
      {host && (
        <form onSubmit={schedule} style={{ marginTop: 10 }}>
          <input placeholder="Class title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
          {err && <div className="error">{err}</div>}
          <button type="submit">Schedule live class</button>
        </form>
      )}
    </div>
  );
}