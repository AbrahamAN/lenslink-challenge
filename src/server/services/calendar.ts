import { and, eq, isNull } from "drizzle-orm";
import { APP_URL } from "../config";
import type { Db } from "../db/client";
import { bookings, photographerProfiles } from "../db/schema";
import { buildCalendar } from "../domain/ics";
import { createShareToken } from "../domain/tokens";
import { HttpError } from "../http/errors";
import { queryBookings } from "./bookings";

/** Returns the photographer's secret feed path, creating the token on first use. */
export function getCalendarFeedPath(db: Db, photographerId: number) {
  const own = eq(photographerProfiles.userId, photographerId);
  db.update(photographerProfiles)
    .set({ calendarToken: createShareToken() })
    .where(and(own, isNull(photographerProfiles.calendarToken)))
    .run();

  const profile = db
    .select({ token: photographerProfiles.calendarToken })
    .from(photographerProfiles)
    .where(own)
    .get();
  if (!profile?.token) throw new HttpError(409, "Save your profile first");
  return `/api/calendar/${profile.token}.ics`;
}

/** Calendar apps cannot log in, so the unguessable token is the permission. */
export function getCalendarFeed(db: Db, token: string) {
  const profile = db
    .select({ id: photographerProfiles.userId })
    .from(photographerProfiles)
    .where(eq(photographerProfiles.calendarToken, token))
    .get();
  if (!profile) throw new HttpError(404, "Calendar not found");

  const confirmed = queryBookings(
    db,
    and(eq(bookings.photographerId, profile.id), eq(bookings.status, "confirmed")),
  );

  // Never includes the client's phone number (ASSUMPTIONS C30).
  return buildCalendar(
    "Lenslink bookings",
    confirmed.map(({ booking, clientName }) => ({
      uid: `booking-${booking.id}@lenslink`,
      startsAt: booking.startsAt,
      endsAt: booking.endsAt,
      summary: `Photo session: ${clientName}`,
      location: booking.location,
      description: `${booking.note}\n${APP_URL}/bookings/${booking.id}`,
    })),
  );
}
