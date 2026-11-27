import { DateTime } from "luxon";
import { useState } from "react";
import type { Booking } from "../../../shared/booking";
import { BookingCard } from "../../components/BookingCard";
import { MonthCalendar } from "../../components/MonthCalendar";
import { formatDate } from "../../format";

/** The booking's calendar date where the session happens. */
const localDate = (booking: Booking) =>
  DateTime.fromISO(booking.startsAt, { zone: booking.timezone }).toFormat("yyyy-MM-dd");

/** Confirmed bookings by day. Cancelled and declined ones are left out (ASSUMPTIONS C29). */
export function CalendarView({ bookings }: { bookings: Booking[] }) {
  const confirmed = bookings.filter((b) => b.status === "confirmed");
  const next = confirmed.find((b) => new Date(b.endsAt) > new Date());
  const [month, setMonth] = useState(() =>
    next ? localDate(next).slice(0, 7) : DateTime.now().toFormat("yyyy-MM"),
  );
  const [selected, setSelected] = useState(() => (next ? localDate(next) : undefined));

  const onDate = (date: string) => confirmed.filter((b) => localDate(b) === date);
  const dayBookings = selected ? onDate(selected) : [];

  return (
    <div className="space-y-4">
      <MonthCalendar
        month={month}
        onMonthChange={setMonth}
        renderDay={(date, dayOfMonth) => {
          const count = onDate(date).length;
          if (count === 0) return <span className="block py-2 text-slate-400">{dayOfMonth}</span>;
          return (
            <button
              type="button"
              aria-pressed={date === selected}
              aria-label={`${formatDate(date)}: ${count} booking${count > 1 ? "s" : ""}`}
              onClick={() => setSelected(date)}
              className="w-full rounded-md bg-indigo-100 py-1 font-medium text-indigo-900 aria-pressed:bg-indigo-600 aria-pressed:text-white"
            >
              {dayOfMonth}
              <span className="block text-xs">{count}</span>
            </button>
          );
        }}
      />
      {dayBookings.length > 0 ? (
        <ul className="space-y-2">
          {dayBookings.map((booking) => (
            <BookingCard key={booking.id} booking={booking} role="photographer" />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-600">Choose a highlighted date to see its bookings.</p>
      )}
    </div>
  );
}
