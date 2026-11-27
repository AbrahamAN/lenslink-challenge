import { Link, Navigate, Route, Routes } from "react-router";
import { useAuth } from "./auth";
import { LoginPage } from "./pages/LoginPage";
import { SignupPage } from "./pages/SignupPage";

export function App() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
        <Link to="/" className="text-lg font-semibold">
          Lenslink
        </Link>
        {user && (
          <div className="flex items-center gap-3 text-sm">
            <span>
              {user.name} · {user.role}
            </span>
            <button type="button" onClick={logout} className="text-indigo-700 underline">
              Log out
            </button>
          </div>
        )}
      </header>
      <main className="mx-auto max-w-4xl p-4">
        <Routes>
          <Route path="/" element={user ? <Home /> : <Navigate to="/login" replace />} />
          {/* Logging in updates `user`, which redirects away from these pages. */}
          <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
          <Route path="/signup" element={user ? <Navigate to="/" replace /> : <SignupPage />} />
          <Route path="*" element={<p>Page not found.</p>} />
        </Routes>
      </main>
    </div>
  );
}

// Placeholder until the photographer list and dashboard are built.
function Home() {
  const { user } = useAuth();
  return <p>{user?.role === "photographer" ? "Your dashboard is coming next." : "Photographers are coming next."}</p>;
}
