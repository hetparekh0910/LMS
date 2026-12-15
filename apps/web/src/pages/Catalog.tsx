import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, money } from "../api";

export default function Catalog() {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => {
      api("GET", `/courses?q=${encodeURIComponent(q)}&pageSize=24`)
        .then((r) => setItems(r.items))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <>
      <h2>Courses</h2>
      <input placeholder="Search courses..." value={q} onChange={(e) => setQ(e.target.value)} />
      {loading && <p className="muted">Loading...</p>}
      {!loading && items.length === 0 && <p className="muted">No courses found.</p>}
      <div className="grid">
        {items.map((c) => (
          <Link key={c.id} to={`/courses/${c.id}`} className="card">
            <h3>{c.title}</h3>
            <p className="muted">{c.instructor.name} · {c._count.enrollments} students</p>
            <p>{c.description.slice(0, 90)}</p>
            <strong>{money(c.price, c.currency)}</strong>
          </Link>
        ))}
      </div>
    </>
  );
}