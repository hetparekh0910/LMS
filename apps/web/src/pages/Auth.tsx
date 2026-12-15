import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth";

export default function Auth() {
  const { login, register } = useAuth();
  const nav = useNavigate();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [f, setF] = useState({ name: "", email: "", password: "", role: "STUDENT" });
  const [err, setErr] = useState("");
  const set = (k: string, v: string) => setF({ ...f, [k]: v });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      const u = mode === "login" ? await login(f.email, f.password) : await register(f.name, f.email, f.password, f.role);
      nav(u.role === "INSTRUCTOR" ? "/instructor" : u.role === "ADMIN" ? "/admin" : "/");
    } catch (e: any) {
      setErr(e.message);
    }
  }

  return (
    <form className="card" style={{ maxWidth: 380, margin: "40px auto" }} onSubmit={submit}>
      <h2>{mode === "login" ? "Log in" : "Create account"}</h2>
      {mode === "register" && <input placeholder="Name" value={f.name} onChange={(e) => set("name", e.target.value)} />}
      <input placeholder="Email" value={f.email} onChange={(e) => set("email", e.target.value)} />
      <input type="password" placeholder="Password (8+ characters)" value={f.password} onChange={(e) => set("password", e.target.value)} />
      {mode === "register" && (
        <select value={f.role} onChange={(e) => set("role", e.target.value)}>
          <option value="STUDENT">I am a student</option>
          <option value="INSTRUCTOR">I am an instructor</option>
        </select>
      )}
      {err && <div className="error">{err}</div>}
      <div className="row">
        <button type="submit">{mode === "login" ? "Log in" : "Sign up"}</button>
        <button type="button" className="link" onClick={() => setMode(mode === "login" ? "register" : "login")}>
          {mode === "login" ? "Need an account?" : "Have an account?"}
        </button>
      </div>
      <p className="muted">Demo: student@lms.test / instructor@lms.test / admin@lms.test, password Password123!</p>
    </form>
  );
}