import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

export default function MyLearning() {
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => { api("GET", "/enrollments/mine").then((r) => setRows(r.enrollments)); }, []);
  if (!rows) return <p className="muted">Loading...</p>;
  return (
    <>
      <h2>My learning</h2>
      {rows.length === 0 && <p className="muted">You have not enrolled in any course yet. <Link to="/">Browse courses</Link></p>}
      <div className="grid">
        {rows.map((e) => (
          <div key={e.id} className="card">
            <h3>{e.course.title}</h3>
            <p className="muted">{e.course.instructor.name}</p>
            <div className="bar"><div style={{ width: `${e.percent}%` }} /></div>
            <p className="muted">{e.percent}% complete</p>
      {e.certificateCode && <p><Link to={`/verify/${e.certificateCode}`}>🎓 Certificate ({e.certificateCode})</Link></p>}
            <Link className="btn" to={`/learn/${e.course.id}`}>{e.percent === 0 ? "Start" : "Continue"}</Link>
          </div>
        ))}
      </div>
    </>
  );
}