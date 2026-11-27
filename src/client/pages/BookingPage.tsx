import type { ReactNode } from "react";
import { Link, useLocation, useParams } from "react-router";
import type { Booking } from "../../shared/booking";
import { displayStatus } from "../../shared/lifecycle";
import { useAuth } from "../auth";
import { Details } from "../components/Details";
import { StatusBadge } from "../components/StatusBadge";
import { Loading, SuccessMessage } from "../components/ui";
import { formatDateTime, formatMoney, formatTime } from "../format";
import { useApi } from "../useApi";
import { BookingActions } from "./BookingActions";
import { BookingReview } from "./BookingReview";
import { ShareLink } from "./ShareLink";

/** One booking, for its client or photographer. Doubles as the confirmation screen. */
export function BookingPage() {
  const { id = "" } = useParams();
  const { user } = useAuth();
  const justBooked = !!useLocation().state?.justBooked;
  const { data, error, reload } = useApi<{ booking: Booking }>(`/bookings/${encodeURIComponent(id)}`);
  if (!user || !data) return <Loading error={error} />;

  const { booking } = data;
  const status = displayStatus(booking);
  const over = status === "cancelled" || status === "declined";

  const money: [string, ReactNode][] = over
    ? [
        ["Deposit paid", formatMoney(booking.depositCents)],
        ["Refund", booking.refundedCents ? `${formatMoney(booking.refundedCents)} refunded` : "Not refunded"],
      ]
    : [
        ["Total", formatMoney(booking.totalCents)],
        ["Deposit paid", formatMoney(booking.depositCents)],
        ["Due after the shoot", formatMoney(booking.totalCents - booking.depositCents)],
      ];

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <Link to="/bookings" className="text-sm text-indigo-700 underline">
        All bookings
      </Link>
      <h1 className="text-2xl font-semibold">{justBooked && !over ? "Booking confirmed" : "Booking"}</h1>
      <SuccessMessage
        message={
          justBooked && !over ? "Your deposit was paid. Confirmation emails went to you and the photographer." : ""
        }
      />
      <Details
        rows={[
          ["Status", <StatusBadge status={status} />],
          ["Photographer review", booking.acceptedAt ? "Accepted" : over ? "—" : "Not reviewed yet"],
          [
            "When",
            `${formatDateTime(booking.startsAt, booking.timezone)} to ${formatTime(booking.endsAt, booking.timezone)}`,
          ],
          ["Time zone", booking.timezone],
          ["Photographer", booking.photographerName],
          ["Client", `${booking.clientName}, ${booking.clientPhone}`],
          ["Location", booking.location],
          ["Note", booking.note],
          ...money,
        ]}
      />
      <BookingActions booking={booking} role={user.role} onChanged={reload} />
      <BookingReview booking={booking} role={user.role} onReviewed={reload} />
      <ShareLink token={booking.shareToken} />
    </div>
  );
}
