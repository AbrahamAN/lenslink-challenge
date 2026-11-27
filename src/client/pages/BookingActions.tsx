import { useState } from "react";
import type { Booking } from "../../shared/booking";
import { isInsideRefundWindow, REFUND_WINDOW_HOURS } from "../../shared/booking-rules";
import type { Role } from "../../shared/domain";
import { availableActions, type BookingAction } from "../../shared/lifecycle";
import { api } from "../api";
import { Button, ErrorMessage } from "../components/ui";
import { formatMoney } from "../format";

const labels: Record<BookingAction, string> = {
  accept: "Accept booking",
  decline: "Decline booking",
  cancel: "Cancel booking",
};

/** What happens to the money, shown before the user confirms. */
function consequence(booking: Booking, role: Role) {
  const deposit = formatMoney(booking.depositCents);
  if (role === "photographer") return `The client gets the ${deposit} deposit back in full.`;
  return isInsideRefundWindow(new Date(booking.startsAt))
    ? `The session is less than ${REFUND_WINDOW_HOURS} hours away, so your ${deposit} deposit will not be refunded.`
    : `Your ${deposit} deposit will be refunded in full.`;
}

export function BookingActions({ booking, role, onChanged }: { booking: Booking; role: Role; onChanged: () => void }) {
  const [confirming, setConfirming] = useState<BookingAction>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const run = async (action: BookingAction) => {
    setPending(true);
    setError("");
    try {
      await api(`/bookings/${booking.id}/${action}`, { method: "POST" });
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setPending(false);
      setConfirming(undefined);
      // Reload either way: after a failure the booking has probably changed.
      onChanged();
    }
  };

  const actions = availableActions(booking, role);
  const secondary = "rounded-md border border-slate-300 bg-white px-4 py-2 font-medium disabled:opacity-50";

  return (
    <div className="space-y-3">
      <ErrorMessage message={error} />
      {confirming ? (
        <div role="alertdialog" aria-label={labels[confirming]} className="space-y-3 rounded-md bg-amber-50 p-3">
          <p className="text-sm">{consequence(booking, role)}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={pending} onClick={() => run(confirming)}>
              Confirm: {labels[confirming].toLowerCase()}
            </Button>
            <button type="button" className={secondary} disabled={pending} onClick={() => setConfirming(undefined)}>
              Keep booking
            </button>
          </div>
        </div>
      ) : (
        actions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {actions.map((action) =>
              action === "accept" ? (
                <Button key={action} type="button" disabled={pending} onClick={() => run(action)}>
                  {labels[action]}
                </Button>
              ) : (
                <button key={action} type="button" className={secondary} onClick={() => setConfirming(action)}>
                  {labels[action]}
                </button>
              ),
            )}
          </div>
        )
      )}
    </div>
  );
}
