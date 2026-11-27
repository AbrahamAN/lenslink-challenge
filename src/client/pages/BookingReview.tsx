import type { Booking } from "../../shared/booking";
import type { Role } from "../../shared/domain";
import { displayStatus } from "../../shared/lifecycle";
import { reviewSchema } from "../../shared/review";
import { api } from "../api";
import { Stars } from "../components/Stars";
import { Button, ErrorMessage, TextArea } from "../components/ui";
import { useZodForm } from "../useZodForm";

type Props = { booking: Booking; role: Role; onReviewed: () => void };

/** Shows the review of a booking, or lets the client write it once the session is completed. */
export function BookingReview({ booking, role, onReviewed }: Props) {
  if (booking.review) {
    return (
      <section className="space-y-1 rounded-lg border border-slate-200 bg-white p-3 text-sm">
        <h2 className="font-medium">Review</h2>
        <Stars rating={booking.review.rating} />
        <p className="break-words">{booking.review.text}</p>
      </section>
    );
  }
  if (role !== "client" || displayStatus(booking) !== "completed") return null;
  return <ReviewForm bookingId={booking.id} onReviewed={onReviewed} />;
}

function ReviewForm({ bookingId, onReviewed }: { bookingId: number; onReviewed: () => void }) {
  const form = useZodForm(reviewSchema, async (review) => {
    await api(`/bookings/${bookingId}/review`, { method: "POST", body: review });
    onReviewed();
  });
  const ratingError = form.errorFor("rating");

  return (
    <form onSubmit={form.onSubmit} noValidate className="space-y-3 rounded-lg border border-slate-200 bg-white p-3">
      <h2 className="font-medium">Rate your session</h2>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Stars</legend>
        <div className="flex flex-wrap gap-x-4">
          {[1, 2, 3, 4, 5].map((value) => (
            <label key={value} className="flex items-center gap-1 py-1">
              <input type="radio" name="rating" value={value} />
              {value} ★
            </label>
          ))}
        </div>
        {ratingError && <p className="text-sm text-red-700">{ratingError}</p>}
      </fieldset>
      <TextArea label="Short review" name="text" maxLength={500} error={form.errorFor("text")} />
      <p className="text-sm text-slate-600">Reviews show your first name and cannot be edited.</p>
      <ErrorMessage message={form.formError} />
      <Button type="submit" disabled={form.pending}>
        Post review
      </Button>
    </form>
  );
}
