import { Link, useLocation, useParams } from "react-router";
import type { Booking } from "../../shared/booking";
import { Loading, SuccessMessage } from "../components/ui";
import { formatDateTime, formatMoney, formatTime } from "../format";
import { useApi } from "../useApi";

/** One booking, for its client or photographer. Doubles as the confirmation screen. */
export function BookingPage() {
  const { id = "" } = useParams();
  const justBooked = !!useLocation().state?.justBooked;
  const { data, error } = useApi<{ booking: Booking }>(`/bookings/${encodeURIComponent(id)}`);
  if (!data) return <Loading error={error} />;

  const { booking } = data;
  const rows = [
    ["Status", booking.status],
    ["When", `${formatDateTime(booking.startsAt, booking.timezone)} to ${formatTime(booking.endsAt, booking.timezone)}`],
    ["Time zone", booking.timezone],
    ["Photographer", booking.photographerName],
    ["Client", `${booking.clientName}, ${booking.clientPhone}`],
    ["Location", booking.location],
    ["Note", booking.note],
    ["Total", formatMoney(booking.totalCents)],
    ["Deposit paid", formatMoney(booking.depositCents)],
    ["Due after the shoot", formatMoney(booking.totalCents - booking.depositCents)],
  ];

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <h1 className="text-2xl font-semibold">{justBooked ? "Booking confirmed" : "Booking"}</h1>
      <SuccessMessage
        message={justBooked ? "Your deposit was paid. Confirmation emails went to you and the photographer." : ""}
      />
      <dl className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[8rem_1fr] gap-2 px-3 py-2 text-sm">
            <dt className="text-slate-500">{label}</dt>
            <dd className={label === "Status" ? "capitalize" : "break-words"}>{value}</dd>
          </div>
        ))}
      </dl>
      <Link to="/" className="inline-block text-indigo-700 underline">
        Back to home
      </Link>
    </div>
  );
}
