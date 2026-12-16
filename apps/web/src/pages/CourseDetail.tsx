import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, loadRazorpay, money } from "../api";
import { useAuth } from "../auth";

export default function CourseDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const [course, setCourse] = useState<any>(null);
  const [enrolled, setEnrolled] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    api("GET", `/courses/${id}`).then((r) => setCourse(r.course)).catch((e) => setErr(e.message));
    if (user?.role === "STUDENT") {
      api("GET", "/enrollments/mine").then((r) => setEnrolled(r.enrollments.some((e: any) => e.course.id === id)));
    }
  }, [id, user]);

  async function enroll() {
    setErr("");
    try {
      await api("POST", "/enrollments", { courseId: id });
      nav(`/learn/${id}`);
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function buy() {
    setErr("");
    try {
      await loadRazorpay();
      const o = await api("POST", "/payments/order", { courseId: id });
      const rz = new (window as any).Razorpay({
        key: o.keyId,
        amount: o.amount,
        currency: o.currency,
        order_id: o.orderId,
        name: "LMS",
        description: course.title,
        prefill: { name: user?.name, email: user?.email },
        handler: async (resp: any) => {
          try {
            await api("POST", "/payments/verify", resp);
            nav(`/learn/${id}`);
          } catch (e: any) {
            setErr(e.message);
          }
        },
      });
      rz.on("payment.failed", (r: any) => setErr(r.error?.description ?? "Payment failed"));
      rz.open();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  if (err && !course) return <p className="error">{err}</p>;
  if (!course) return <p className="muted">Loading...</p>;

  return (
    <>
      <h2>{course.title}</h2>
      <p className="muted">By {course.instructor.name} · {course._count.enrollments} students · <span className="badge">{course.status}</span></p>
      <p>{course.description}</p>
      <div className="row" style={{ marginBottom: 16 }}>
        <strong>{money(course.price, course.currency)}</strong>
        {enrolled ? (
          <Link className="btn" to={`/learn/${id}`}>Continue learning</Link>
        ) : user?.role === "STUDENT" ? (
          course.price === 0 ? (
            <button onClick={enroll}>Enroll for free</button>
          ) : (
            <button onClick={buy}>Buy for {money(course.price, course.currency)}</button>
          )
        ) : !user ? (
          <Link className="btn" to="/login">Log in to enroll</Link>
        ) : null}
      </div>
      {err && <div className="error">{err}</div>}
      <h3>Curriculum</h3>
      {course.sections.map((s: any) => (
        <div key={s.id} className="card" style={{ marginBottom: 8 }}>
          <strong>{s.title}</strong>
          {s.lessons.map((l: any) => (
            <div key={l.id} className="muted">• {l.title} {l.durationSec ? `(${Math.round(l.durationSec / 60)} min)` : ""}</div>
          ))}
        </div>
      ))}
    </>
  );
}