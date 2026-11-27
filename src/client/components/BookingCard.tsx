import { Link } from "react-router";
import type { Booking } from "../../shared/booking";
import type { Role } from "../../shared/domain";
import { displayStatus } from "../../shared/lifecycle";
import { formatDateTime } from "../format";
import { StatusBadge } from "./StatusBadge";

/** A booking in a list, showing the other person's name. */
export function BookingCard({ booking, role }: { booking: Booking; role: Role }) {
  const status = displayStatus(booking);

  return (
    <li>
      <Link
        to={`/bookings/${booking.id}`}
        className="block rounded-lg border border-slate-200 bg-white p-3 text-sm hover:border-indigo-400"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium">{formatDateTime(booking.startsAt, booking.timezone)}</span>
          <StatusBadge status={status} />
        </div>
        <p>{role === "client" ? booking.photographerName : booking.clientName}</p>
        <p className="text-slate-600">{booking.location}</p>
        <p className="text-slate-600">{booking.note}</p>
        {role === "photographer" && status === "upcoming" && !booking.acceptedAt && (
          <p className="mt-1 font-medium text-amber-800">Needs your review</p>
        )}
      </Link>
    </li>
  );
}
