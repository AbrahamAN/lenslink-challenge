import { Link } from "react-router";
import type { Booking } from "../../shared/booking";
import type { Role } from "../../shared/domain";
import { displayStatus } from "../../shared/lifecycle";
import { useAuth } from "../auth";
import { StatusBadge } from "../components/StatusBadge";
import { Loading } from "../components/ui";
import { formatDateTime } from "../format";
import { useApi } from "../useApi";

/** Upcoming and past bookings, for either role. */
export function BookingsPage() {
  const { user } = useAuth();
  const { data, error } = useApi<{ bookings: Booking[] }>("/bookings");
  if (!user || !data) return <Loading error={error} />;

  const upcoming = data.bookings.filter((b) => displayStatus(b) === "upcoming");
  // The API sorts by start time; history reads better newest first.
  const history = data.bookings.filter((b) => displayStatus(b) !== "upcoming").reverse();

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <BookingList title="Upcoming" bookings={upcoming} role={user.role} empty="No upcoming bookings." />
      <BookingList title="History" bookings={history} role={user.role} empty="No past bookings." />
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
          <li key={booking.id}>
            <Link
              to={`/bookings/${booking.id}`}
              className="block rounded-lg border border-slate-200 bg-white p-3 text-sm hover:border-indigo-400"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">{formatDateTime(booking.startsAt, booking.timezone)}</span>
                <StatusBadge status={displayStatus(booking)} />
              </div>
              <p>{role === "client" ? booking.photographerName : booking.clientName}</p>
              <p className="text-slate-600">{booking.location}</p>
              <p className="text-slate-600">{booking.note}</p>
              {role === "photographer" && displayStatus(booking) === "upcoming" && !booking.acceptedAt && (
                <p className="mt-1 font-medium text-amber-800">Needs your review</p>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
