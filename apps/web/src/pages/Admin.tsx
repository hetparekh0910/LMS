import { useEffect, useState } from "react";
import { api } from "../api";

export default function Admin() {
  const [courses, setCourses] = useState<any[]>([]);
  const [err, setErr] = useState("");
  const load = () => api("GET", "/admin/courses").then((r) => setCourses(r.courses));
  useEffect(() => { load(); }, []);

  const act = (id: string, action: "approve" | "unpublish") =>
    api("POST", `/admin/courses/${id}/${action}`).then(load).catch((e) => setErr(e.message));

  return (
    <>
      <h2>Course moderation</h2>
            {!courses.some((c) => c.status === "PENDING_REVIEW") && (
        <p className="muted">No courses are waiting for approval. A course appears here once an instructor clicks "Submit for review" (it needs at least one lesson with a READY video).</p>
      )}
      {err && <div className="error">{err}</div>}
      {courses.map((c) => (
        <div key={c.id} className="card row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
          <div>
            <strong>{c.title}</strong> <span className="badge">{c.status}</span>
            <div className="muted">{c.instructor.name} ({c.instructor.email})</div>
          </div>
          <div className="row">
            {c.status === "PENDING_REVIEW" && <button onClick={() => act(c.id, "approve")}>Approve</button>}
            {c.status === "PUBLISHED" && <button className="secondary" onClick={() => act(c.id, "unpublish")}>Unpublish</button>}
          </div>
        </div>
      ))}
    </>
  );
}