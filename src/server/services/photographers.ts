import { and, asc, count, eq, gt, sql } from "drizzle-orm";
import type { Availability, OpenDay, Photographer, ProfileInput } from "../../shared/photographer";
import type { Db } from "../db/client";
import {
  blockedDates,
  bookings,
  photographerProfiles,
  reviews,
  sessionLengths,
  users,
  weeklyAvailability,
} from "../db/schema";
import { findOpenSlots } from "../domain/slots";
import { HttpError } from "../http/errors";

/** Photographers with a profile. Accounts without one are not listed. */
function queryPhotographers(db: Db, id?: number): Photographer[] {
  const profiles = db
    .select({
      id: photographerProfiles.userId,
      name: users.name,
      bio: photographerProfiles.bio,
      city: photographerProfiles.city,
      hourlyRateCents: photographerProfiles.hourlyRateCents,
      timezone: photographerProfiles.timezone,
    })
    .from(photographerProfiles)
    .innerJoin(users, eq(users.id, photographerProfiles.userId))
    .where(id === undefined ? undefined : eq(photographerProfiles.userId, id))
    .orderBy(asc(users.name))
    .all();

  const lengths = db
    .select()
    .from(sessionLengths)
    .where(id === undefined ? undefined : eq(sessionLengths.photographerId, id))
    .orderBy(asc(sessionLengths.minutes))
    .all();

  const ratings = db
    .select({
      photographerId: bookings.photographerId,
      average: sql<number>`avg(${reviews.rating})`,
      count: count(),
    })
    .from(reviews)
    .innerJoin(bookings, eq(bookings.id, reviews.bookingId))
    .where(id === undefined ? undefined : eq(bookings.photographerId, id))
    .groupBy(bookings.photographerId)
    .all();

  return profiles.map((profile) => {
    const rating = ratings.find((r) => r.photographerId === profile.id);
    return {
      ...profile,
      sessionLengths: lengths.filter((l) => l.photographerId === profile.id).map((l) => l.minutes),
      rating: rating ? { average: rating.average, count: rating.count } : null,
    };
  });
}

export const listPhotographers = (db: Db) => queryPhotographers(db);

export const findPhotographer = (db: Db, id: number) => queryPhotographers(db, id)[0];

export function getPhotographer(db: Db, id: number) {
  const photographer = findPhotographer(db, id);
  if (!photographer) throw new HttpError(404, "Photographer not found");
  return photographer;
}

export function saveProfile(db: Db, userId: number, { hourlyRate, sessionLengths: lengths, ...input }: ProfileInput) {
  const profile = { ...input, hourlyRateCents: Math.round(hourlyRate * 100) };
  db.transaction((tx) => {
    tx.insert(photographerProfiles)
      .values({ userId, ...profile })
      .onConflictDoUpdate({ target: photographerProfiles.userId, set: profile })
      .run();
    tx.delete(sessionLengths).where(eq(sessionLengths.photographerId, userId)).run();
    tx.insert(sessionLengths)
      .values(lengths.map((minutes) => ({ photographerId: userId, minutes })))
      .run();
  });
  return getPhotographer(db, userId);
}

export function getAvailability(db: Db, photographerId: number): Availability {
  const windows = db
    .select({
      weekday: weeklyAvailability.weekday,
      startMinute: weeklyAvailability.startMinute,
      endMinute: weeklyAvailability.endMinute,
    })
    .from(weeklyAvailability)
    .where(eq(weeklyAvailability.photographerId, photographerId))
    .orderBy(asc(weeklyAvailability.weekday))
    .all();

  const blocked = db
    .select({ date: blockedDates.date })
    .from(blockedDates)
    .where(eq(blockedDates.photographerId, photographerId))
    .orderBy(asc(blockedDates.date))
    .all();

  return { windows, blockedDates: blocked.map((b) => b.date) };
}

/** Replaces the whole schedule. Existing bookings are deliberately left alone (ASSUMPTIONS C15). */
export function saveAvailability(db: Db, photographerId: number, input: Availability) {
  if (!findPhotographer(db, photographerId)) throw new HttpError(409, "Save your profile first");

  db.transaction((tx) => {
    tx.delete(weeklyAvailability).where(eq(weeklyAvailability.photographerId, photographerId)).run();
    tx.delete(blockedDates).where(eq(blockedDates.photographerId, photographerId)).run();
    if (input.windows.length > 0) {
      tx.insert(weeklyAvailability)
        .values(input.windows.map((window) => ({ photographerId, ...window })))
        .run();
    }
    if (input.blockedDates.length > 0) {
      tx.insert(blockedDates)
        .values(input.blockedDates.map((date) => ({ photographerId, date })))
        .run();
    }
  });
  return getAvailability(db, photographerId);
}

export function getOpenSlots(db: Db, photographerId: number, lengthMinutes: number, now = new Date()): OpenDay[] {
  const photographer = getPhotographer(db, photographerId);
  if (!photographer.sessionLengths.includes(lengthMinutes)) {
    throw new HttpError(400, "This photographer does not offer that session length");
  }

  const busy = db
    .select({ startsAt: bookings.startsAt, endsAt: bookings.endsAt })
    .from(bookings)
    .where(
      and(eq(bookings.photographerId, photographerId), eq(bookings.status, "confirmed"), gt(bookings.endsAt, now)),
    )
    .all();

  return findOpenSlots({
    ...getAvailability(db, photographerId),
    zone: photographer.timezone,
    busy,
    lengthMinutes,
    now,
  });
}
