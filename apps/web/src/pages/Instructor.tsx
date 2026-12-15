import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, money } from "../api";

export default function Instructor() {
  const [courses, setCourses] = useState<any[]>([]);
  const [f, setF] = useState({ title: "", description: "", category: "", price: "0" });
  const [err, setErr] = useState("");
    const nav = useNavigate();
  const load = () => api("GET", "/courses/mine").then((r) => setCourses(r.courses));
  useEffect(() => { load(); }, []);

    async function create(e: FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      const r = await api("POST", "/courses", {
        title: f.title,
        description: f.description,
        category: f.category || undefined,
        price: Math.round(Number(f.price) * 100),
      });
      nav(`/instructor/courses/${r.course.id}`);
    } catch (e: any) {
      setErr(e.message);
    }
  }

  return (
    <>
      <h2>My courses</h2>
      <div className="grid" style={{ marginBottom: 24 }}>
        {courses.map((c) => (
          <Link key={c.id} to={`/instructor/courses/${c.id}`} className="card">
          <h3>{c.title} →</h3>
            <span className="badge">{c.status}</span>
            <p className="muted">{c._count.sections} sections · {c._count.enrollments} students · {money(c.price, c.currency)}</p>
          </Link>
        ))}
      </div>
      <form className="card" onSubmit={create} style={{ maxWidth: 520 }}>
        <h3>New course</h3>
        <input placeholder="Title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        <textarea style={{ minHeight: 70, fontFamily: "inherit" }} placeholder="Description (10+ characters)" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        <input placeholder="Category" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} />
        <input type="number" min="0" placeholder="Price in INR (0 = free)" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
        {err && <div className="error">{err}</div>}
        <button type="submit">Create course</button>
      </form>
    </>
  );
}