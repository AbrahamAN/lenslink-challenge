import { Link, Navigate, Route, Routes } from "react-router";
import { useAuth } from "./auth";
import { BookingPage } from "./pages/BookingPage";
import { LoginPage } from "./pages/LoginPage";
import { PhotographerPage } from "./pages/photographer/PhotographerPage";
import { PhotographersPage } from "./pages/PhotographersPage";
import { SetupPage } from "./pages/setup/SetupPage";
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
          <div className="flex flex-wrap items-center gap-3 text-sm">
            {user.role === "photographer" && (
              <Link to="/setup" className="text-indigo-700 underline">
                Profile & availability
              </Link>
            )}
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
        <AppRoutes />
      </main>
    </div>
  );
}

// These guards only shape the UI. The API enforces every permission itself.
function AppRoutes() {
  const { user } = useAuth();

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      {user.role === "client" ? (
        <>
          <Route path="/" element={<PhotographersPage />} />
          <Route path="/photographers/:id" element={<PhotographerPage />} />
        </>
      ) : (
        <>
          {/* Placeholder until the dashboard is built. */}
          <Route path="/" element={<p>Your bookings dashboard is coming next.</p>} />
          <Route path="/setup" element={<SetupPage />} />
        </>
      )}
      <Route path="/bookings/:id" element={<BookingPage />} />
      {/* Logging in updates `user`, which redirects away from these pages. */}
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route path="/signup" element={<Navigate to="/" replace />} />
      <Route path="*" element={<p>Page not found.</p>} />
    </Routes>
  );
}
