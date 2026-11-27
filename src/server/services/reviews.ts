import { desc, eq } from "drizzle-orm";
import type { PublicUser } from "../../shared/auth";
import { displayStatus } from "../../shared/lifecycle";
import type { PublicReview, ReviewInput } from "../../shared/review";
import type { Db } from "../db/client";
import { bookings, reviews, users } from "../db/schema";
import { HttpError } from "../http/errors";
import { getBooking } from "./bookings";

export function createReview(db: Db, client: PublicUser, bookingId: number, input: ReviewInput, now = new Date()) {
  // Throws 404 unless this client owns the booking.
  const booking = getBooking(db, bookingId, client.id);
  if (displayStatus(booking, now) !== "completed") {
    throw new HttpError(409, "You can review a session after it is completed");
  }

  const created = db
    .insert(reviews)
    .values({ bookingId, ...input })
    .onConflictDoNothing()
    .returning()
    .get();
  if (!created) throw new HttpError(409, "You have already reviewed this session");
  return getBooking(db, bookingId, client.id);
}

export function listReviews(db: Db, photographerId: number): PublicReview[] {
  return db
    .select({ rating: reviews.rating, text: reviews.text, createdAt: reviews.createdAt, name: users.name })
    .from(reviews)
    .innerJoin(bookings, eq(bookings.id, reviews.bookingId))
    .innerJoin(users, eq(users.id, bookings.clientId))
    .where(eq(bookings.photographerId, photographerId))
    .orderBy(desc(reviews.createdAt))
    .all()
    .map(({ name, createdAt, ...review }) => ({
      ...review,
      reviewerName: name.split(/\s+/)[0] ?? name,
      createdAt: createdAt.toISOString(),
    }));
}
