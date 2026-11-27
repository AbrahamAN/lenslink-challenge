import { useNavigate } from "react-router";
import { bookingDetailsSchema, type Booking } from "../../../shared/booking";
import { isInsideRefundWindow, REFUND_WINDOW_HOURS } from "../../../shared/booking-rules";
import type { Photographer } from "../../../shared/photographer";
import { priceSession } from "../../../shared/pricing";
import { api, ApiError } from "../../api";
import { Button, ErrorMessage, Field, TextArea } from "../../components/ui";
import { formatDateTime, formatLength, formatMoney } from "../../format";
import { useZodForm } from "../../useZodForm";

type Props = {
  photographer: Photographer;
  length: number;
  startsAt: string | undefined;
  /** Called when the server says the chosen time can no longer be booked. */
  onConflict: () => void;
};

/** Always rendered, so typed details survive when the client picks another time. */
export function BookingForm({ photographer, length, startsAt, onConflict }: Props) {
  const navigate = useNavigate();
  const { totalCents, depositCents } = priceSession(photographer.hourlyRateCents, length);

  const form = useZodForm(bookingDetailsSchema, async (details) => {
    if (!startsAt) return;
    try {
      const { booking } = await api<{ booking: Booking }>("/bookings", {
        method: "POST",
        body: {
          ...details,
          photographerId: photographer.id,
          lengthMinutes: length,
          startsAt,
          expectedTotalCents: totalCents,
        },
      });
      navigate(`/bookings/${booking.id}`, { state: { justBooked: true } });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) onConflict();
      throw error;
    }
  });

  return (
    <form onSubmit={form.onSubmit} noValidate className="space-y-4 border-t border-slate-200 pt-4">
      <h2 className="text-xl font-semibold">Your booking</h2>
      <div className="rounded-md bg-slate-100 p-3 text-sm">
        <p className="font-medium">
          {startsAt ? formatDateTime(startsAt, photographer.timezone) : "Choose a date and time above"} ·{" "}
          {formatLength(length)}
        </p>
        <p>
          Total {formatMoney(totalCents)}. Pay a 30% deposit of {formatMoney(depositCents)} now and the rest after the
          shoot.
        </p>
        {startsAt && isInsideRefundWindow(new Date(startsAt)) ? (
          <p className="mt-2 font-medium text-amber-800">
            This session is less than {REFUND_WINDOW_HOURS} hours away: the deposit will not be refunded if you cancel.
          </p>
        ) : (
          <p className="mt-2">
            The deposit is refunded if you cancel at least {REFUND_WINDOW_HOURS} hours before the session.
          </p>
        )}
      </div>

      <Field label="Shoot location" name="location" error={form.errorFor("location")} />
      <TextArea label="Note (type of shoot, number of people)" name="note" error={form.errorFor("note")} />
      <Field label="Phone" name="phone" type="tel" autoComplete="tel" error={form.errorFor("phone")} />

      <fieldset className="space-y-4">
        <legend className="mb-1 font-medium">Card for the deposit</legend>
        <p className="text-sm text-slate-600">
          Demo payment, no real money. Use 4242 4242 4242 4242 to succeed or 4000 0000 0000 0002 to be declined, with any
          future expiry and CVC.
        </p>
        <Field
          label="Card number"
          name="cardNumber"
          inputMode="numeric"
          autoComplete="off"
          error={form.errorFor("cardNumber")}
        />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Expiry (MM/YY)" name="expiry" autoComplete="off" error={form.errorFor("expiry")} />
          <Field label="CVC" name="cvc" inputMode="numeric" autoComplete="off" error={form.errorFor("cvc")} />
        </div>
      </fieldset>

      <ErrorMessage message={form.formError} />
      <Button type="submit" disabled={!startsAt || form.pending} className="w-full">
        {form.pending ? "Booking…" : `Pay ${formatMoney(depositCents)} and book`}
      </Button>
    </form>
  );
}
