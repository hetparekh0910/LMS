import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api";

export default function Verify() {
  const { code } = useParams();
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState("");
  useEffect(() => { api("GET", `/certificates/verify/${code}`).then(setD).catch((e) => setErr(e.message)); }, [code]);

  if (err) return <div className="card"><h2 className="error">Not a valid certificate</h2><p className="muted">No certificate matches the code {code}.</p></div>;
  if (!d) return <p className="muted">Checking...</p>;
  return (
    <div className="card" style={{ maxWidth: 520, margin: "30px auto" }}>
      <h2 className="ok">✓ Valid certificate</h2>
      <p><strong>{d.studentName}</strong> completed <strong>{d.courseTitle}</strong></p>
      <p className="muted">Instructor: {d.instructorName}<br />Issued {new Date(d.issuedAt).toLocaleDateString("en-IN")}<br />ID {d.code}</p>
    </div>
  );
}