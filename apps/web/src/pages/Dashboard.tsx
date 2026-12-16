import { useEffect, useState } from "react";
import { Bar, Line } from "react-chartjs-2";
import {
  BarElement, CategoryScale, Chart as ChartJS, Filler, Legend, LinearScale, LineElement, PointElement, Tooltip,
} from "chart.js";
import { api } from "../api";

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Tooltip, Legend, Filler);

const inr = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(paise / 100);

export default function Dashboard() {
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const load = () => api("GET", "/instructor/earnings").then(setD).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  async function payout() {
    setBusy(true);
    setErr("");
    try { await api("POST", "/instructor/payouts"); await load(); } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  if (!d) return <p className="muted">{err || "Loading..."}</p>;
  const t = d.totals;
  const stats: [string, string][] = [
    ["Net earnings", inr(t.net)],
    ["Available balance", inr(t.available)],
    ["Gross sales", inr(t.gross)],
    ["Platform fee", inr(t.platformFee)],
    ["Paid out", inr(t.paidOut)],
    ["Sales / students", `${t.sales} / ${t.students}`],
  ];

  return (
    <>
      <h2>Revenue dashboard</h2>
      {err && <div className="error">{err}</div>}
      <div className="grid" style={{ marginBottom: 20 }}>
        {stats.map(([k, v]) => (
          <div key={k} className="card"><div className="muted">{k}</div><h3 style={{ margin: "4px 0 0" }}>{v}</h3></div>
        ))}
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h3>Earnings, last 30 days (net, INR)</h3>
        <Line
          data={{
            labels: d.daily.map((x: any) => x.date.slice(5)),
            datasets: [{ label: "Net earnings", data: d.daily.map((x: any) => x.net / 100), borderColor: "#2457d6", backgroundColor: "rgba(36,87,214,0.15)", fill: true, tension: 0.3 }],
          }}
        />
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h3>Revenue by course (net, INR)</h3>
        <Bar
          data={{
            labels: d.byCourse.map((c: any) => c.title),
            datasets: [{ label: "Net revenue", data: d.byCourse.map((c: any) => c.net / 100), backgroundColor: "#2457d6" }],
          }}
        />
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h3 style={{ margin: 0 }}>Payouts (simulated, test mode)</h3>
          <button disabled={busy || t.available <= 0} onClick={payout}>Withdraw {inr(t.available)}</button>
        </div>
        {d.payouts.length === 0 && <p className="muted">No payouts yet.</p>}
        {d.payouts.map((p: any) => (
          <div key={p.id} className="muted">{new Date(p.createdAt).toLocaleString("en-IN")} · {inr(p.amount)} · {p.status}</div>
        ))}
      </div>

      <div className="card">
        <h3>Courses</h3>
        {d.byCourse.map((c: any) => (
          <div key={c.id} className="row" style={{ justifyContent: "space-between" }}>
            <span>{c.title}</span><span className="muted">{c.enrollments} students · {c.sales} paid sales · {inr(c.net)}</span>
          </div>
        ))}
      </div>
    </>
  );
}