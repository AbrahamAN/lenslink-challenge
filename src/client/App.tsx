import { Link, Navigate, NavLink, Route, Routes } from "react-router";
import type { Role } from "../shared/domain";
import { useAuth } from "./auth";
import { BookingPage } from "./pages/BookingPage";
import { BookingsPage } from "./pages/BookingsPage";
import { LoginPage } from "./pages/LoginPage";
import { MessagesPage } from "./pages/MessagesPage";
import { PhotographerPage } from "./pages/photographer/PhotographerPage";
import { PhotographersPage } from "./pages/PhotographersPage";
import { SetupPage } from "./pages/setup/SetupPage";
import { SharedBookingPage } from "./pages/SharedBookingPage";
import { SignupPage } from "./pages/SignupPage";

const navigation: Record<Role, [path: string, label: string][]> = {
  client: [
    ["/", "Photographers"],
    ["/bookings", "My bookings"],
    ["/messages", "Messages"],
  ],
  photographer: [
    ["/", "Bookings"],
    ["/setup", "Availability"],
    ["/messages", "Messages"],
  ],
};

export function App() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
        <Link to="/" className="text-lg font-semibold">
          Lenslink
        </Link>
        {user && (
          <>
            <nav className="flex flex-wrap gap-3 text-sm">
              {navigation[user.role].map(([path, label]) => (
                <NavLink
                  key={path}
                  to={path}
                  end
                  className="text-indigo-700 underline aria-[current=page]:font-semibold aria-[current=page]:no-underline"
                >
                  {label}
                </NavLink>
              ))}
            </nav>
            <div className="flex items-center gap-3 text-sm">
              <span>
                {user.name} · {user.role}
              </span>
              <button type="button" onClick={logout} className="text-indigo-700 underline">
                Log out
              </button>
            </div>
          </>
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
  const shared = <Route path="/booking/:token" element={<SharedBookingPage />} />;

  if (!user) {
    return (
      <Routes>
        {shared}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      {shared}
      {user.role === "client" ? (
        <>
          <Route path="/" element={<PhotographersPage />} />
          <Route path="/photographers/:id" element={<PhotographerPage />} />
        </>
      ) : (
        <>
          <Route path="/" element={<BookingsPage />} />
          <Route path="/setup" element={<SetupPage />} />
        </>
      )}
      <Route path="/bookings" element={<BookingsPage />} />
      <Route path="/bookings/:id" element={<BookingPage />} />
      <Route path="/messages" element={<MessagesPage />} />
      {/* Logging in updates `user`, which redirects away from these pages. */}
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route path="/signup" element={<Navigate to="/" replace />} />
      <Route path="*" element={<p>Page not found.</p>} />
    </Routes>
  );
}
