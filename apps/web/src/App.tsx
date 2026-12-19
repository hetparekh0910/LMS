import { ReactNode } from "react";
import { Link, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { useAuth } from "./auth";
import Admin from "./pages/Admin";
import Auth from "./pages/Auth";
import Builder from "./pages/Builder";
import Catalog from "./pages/Catalog";
import CourseDetail from "./pages/CourseDetail";
import Dashboard from "./pages/Dashboard";
import Instructor from "./pages/Instructor";
import Learn from "./pages/Learn";
import MyLearning from "./pages/MyLearning";
import Quiz from "./pages/Quiz";
import Verify from "./pages/Verify";
import LiveRoom from "./pages/LiveRoom";

function Guard({ roles, children }: { roles?: string[]; children: ReactNode }) {
  const { user, ready } = useAuth();
  if (!ready) return <p className="muted">Loading...</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  return (
    <>
      <header className="nav">
        <Link to="/" className="brand">LMS</Link>
        <nav>
          <Link to="/">Courses</Link>
          {user?.role === "STUDENT" && <Link to="/my">My learning</Link>}
          {user?.role === "INSTRUCTOR" && <Link to="/instructor">Instructor</Link>}
          {user?.role === "INSTRUCTOR" && <Link to="/instructor/dashboard">Earnings</Link>}
          {user?.role === "ADMIN" && <Link to="/admin">Admin</Link>}
          {user ? (
            <>
              <span className="muted">{user.name} ({user.role.toLowerCase()})</span>
              <button className="link" onClick={() => { logout(); nav("/"); }}>Log out</button>
            </>
          ) : (
            <Link to="/login">Log in</Link>
          )}
        </nav>
      </header>
      <main className="container">
        <Routes>
          <Route path="/" element={<Catalog />} />
          <Route path="/login" element={<Auth />} />
          <Route path="/verify/:code" element={<Verify />} />
          <Route path="/courses/:id" element={<CourseDetail />} />
          <Route path="/my" element={<Guard roles={["STUDENT"]}><MyLearning /></Guard>} />
          <Route path="/learn/:courseId" element={<Guard><Learn /></Guard>} />
          <Route path="/quiz/:id" element={<Guard roles={["STUDENT", "INSTRUCTOR", "ADMIN"]}><Quiz /></Guard>} />
          <Route path="/instructor" element={<Guard roles={["INSTRUCTOR"]}><Instructor /></Guard>} />
          <Route path="/instructor/dashboard" element={<Guard roles={["INSTRUCTOR"]}><Dashboard /></Guard>} />
          <Route path="/instructor/courses/:id" element={<Guard roles={["INSTRUCTOR"]}><Builder /></Guard>} />
          <Route path="/admin" element={<Guard roles={["ADMIN"]}><Admin /></Guard>} />
          <Route path="/live/:id" element={<Guard><LiveRoom /></Guard>} />
        </Routes>
      </main>
    </>
  );
}