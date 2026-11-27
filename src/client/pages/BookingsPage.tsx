import { useState } from "react";
import type { Booking } from "../../shared/booking";
import type { Role } from "../../shared/domain";
import { displayStatus } from "../../shared/lifecycle";
import { useAuth } from "../auth";
import { BookingCard } from "../components/BookingCard";
import { Loading } from "../components/ui";
import { useApi } from "../useApi";
import { CalendarSync } from "./dashboard/CalendarSync";
import { CalendarView } from "./dashboard/CalendarView";

const VIEWS = ["list", "calendar"] as const;

/** A client's bookings, or the photographer's dashboard with a calendar view. */
export function BookingsPage() {
  const { user } = useAuth();
  const { data, error } = useApi<{ bookings: Booking[] }>("/bookings");
  const [view, setView] = useState<(typeof VIEWS)[number]>("list");
  if (!user || !data) return <Loading error={error} />;

  const upcoming = data.bookings.filter((b) => displayStatus(b) === "upcoming");
  // The API sorts by start time; history reads better newest first.
  const history = data.bookings.filter((b) => displayStatus(b) !== "upcoming").reverse();

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      {user.role === "photographer" && (
        <div role="group" aria-label="View" className="flex gap-2">
          {VIEWS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={view === option}
              onClick={() => setView(option)}
              className="rounded-md border border-slate-300 bg-white px-4 py-1 capitalize aria-pressed:border-indigo-600 aria-pressed:bg-indigo-600 aria-pressed:text-white"
            >
              {option}
            </button>
          ))}
        </div>
      )}
      {view === "calendar" ? (
        <>
          <CalendarView bookings={data.bookings} />
          <CalendarSync />
        </>
      ) : (
        <>
          <BookingList title="Upcoming" bookings={upcoming} role={user.role} empty="No upcoming bookings." />
          <BookingList title="History" bookings={history} role={user.role} empty="No past bookings." />
        </>
      )}
    </div>
  );
}

function BookingList({ title, bookings, role, empty }: { title: string; bookings: Booking[]; role: Role; empty: string }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      {bookings.length === 0 && <p className="text-slate-500">{empty}</p>}
      <ul className="space-y-2">
        {bookings.map((booking) => (
          <BookingCard key={booking.id} booking={booking} role={role} />
        ))}
      </ul>
    </section>
  );
}
