import { useParams } from "react-router";
import type { SharedBooking } from "../../shared/booking";
import { Details } from "../components/Details";
import { StatusBadge } from "../components/StatusBadge";
import { Loading } from "../components/ui";
import { formatDateTime, formatTime } from "../format";
import { useApi } from "../useApi";

/** The public, read-only view behind a share link. Works without logging in. */
export function SharedBookingPage() {
  const { token = "" } = useParams();
  const { data, error } = useApi<{ booking: SharedBooking }>(`/shared/${encodeURIComponent(token)}`);

  return (
    <div className="mx-auto max-w-lg space-y-4">
      {/* React moves this into <head>: share links must not appear in search results. */}
      <meta name="robots" content="noindex" />
      <h1 className="text-2xl font-semibold">Shared booking</h1>
      {data ? (
        <Details
          rows={[
            ["Status", <StatusBadge status={data.booking.status} />],
            [
              "When",
              `${formatDateTime(data.booking.startsAt, data.booking.timezone)} to ${formatTime(data.booking.endsAt, data.booking.timezone)}`,
            ],
            ["Time zone", data.booking.timezone],
            ["Address", data.booking.location],
            ["Client", data.booking.clientName],
            ["Client phone", data.booking.maskedPhone],
            ["Photographer", data.booking.photographerName],
          ]}
        />
      ) : (
        <Loading error={error} />
      )}
    </div>
  );
}
