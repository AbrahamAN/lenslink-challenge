import { DateTime } from "luxon";
import { priceSession } from "../../shared/pricing";
import { createShareToken } from "../domain/tokens";
import { hashPassword } from "../services/auth";
import type { Db } from "./client";
import {
  blockedDates,
  bookings,
  notifications,
  payments,
  photographerProfiles,
  reviews,
  sessionLengths,
  sessions,
  users,
  weeklyAvailability,
} from "./schema";

// Local demo credentials only. Listed in the README so reviewers can try both roles.
const DEMO_PASSWORD = "demo1234";

const ANA_ZONE = "America/Mexico_City";
const MARCUS_ZONE = "America/New_York";
const WEEKDAYS = [1, 2, 3, 4, 5];
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

/** Local midnight of the first matching weekday at least `daysAhead` days from today. */
function nextDay(zone: string, daysAhead: number, weekdays: number[]) {
  let day = DateTime.now().setZone(zone).startOf("day").plus({ days: daysAhead });
  while (!weekdays.includes(day.weekday)) day = day.plus({ days: 1 });
  return day;
}

/** A session in the next day (08:00 to 19:00 local), so the demo always has a reminder due. */
function startingSoon(zone: string) {
  const soon = DateTime.now().setZone(zone).plus({ hours: 3 }).startOf("hour");
  if (soon.hour < 8) return soon.set({ hour: 8 });
  if (soon.hour > 19) return soon.plus({ days: 1 }).set({ hour: 8 });
  return soon;
}

/** Replaces all data. Dates are relative to now, so the demo never goes stale. */
export async function seed(db: Db) {
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  db.transaction((tx) => {
    // Children first, to respect foreign keys.
    for (const table of [
      notifications,
      reviews,
      payments,
      bookings,
      blockedDates,
      weeklyAvailability,
      sessionLengths,
      photographerProfiles,
      sessions,
      users,
    ]) {
      tx.delete(table).run();
    }

    const addUser = (email: string, name: string, role: "client" | "photographer") =>
      tx.insert(users).values({ email, name, role, passwordHash }).returning().get();

    const carla = addUser("client@example.com", "Carla Gomez", "client");
    const david = addUser("client2@example.com", "David Kim", "client");
    const ana = addUser("ana@example.com", "Ana Torres", "photographer");
    const marcus = addUser("marcus@example.com", "Marcus Lee", "photographer");

    tx.insert(photographerProfiles)
      .values([
        {
          userId: ana.id,
          bio: "Natural-light portraits and family sessions on location.",
          city: "Mexico City",
          hourlyRateCents: 12_000,
          timezone: ANA_ZONE,
        },
        {
          userId: marcus.id,
          bio: "Events and small-business photography.",
          city: "New York",
          hourlyRateCents: 15_000,
          timezone: MARCUS_ZONE,
        },
      ])
      .run();

    tx.insert(sessionLengths)
      .values([
        ...[60, 120].map((minutes) => ({ photographerId: ana.id, minutes })),
        ...[30, 60, 90].map((minutes) => ({ photographerId: marcus.id, minutes })),
      ])
      .run();

    tx.insert(weeklyAvailability)
      .values([
        ...WEEKDAYS.map((weekday) => ({ photographerId: ana.id, weekday, startMinute: 9 * 60, endMinute: 17 * 60 })),
        ...EVERY_DAY.map((weekday) => ({ photographerId: marcus.id, weekday, startMinute: 8 * 60, endMinute: 20 * 60 })),
      ])
      .run();

    tx.insert(blockedDates)
      .values({ photographerId: ana.id, date: nextDay(ANA_ZONE, 8, WEEKDAYS).toFormat("yyyy-MM-dd") })
      .run();

    const addBooking = (input: {
      clientId: number;
      photographerId: number;
      rateCents: number;
      start: DateTime;
      minutes: number;
      location: string;
      note: string;
      accepted?: boolean;
      cancelledByClient?: boolean;
      review?: { rating: number; text: string };
    }) => {
      const price = priceSession(input.rateCents, input.minutes);
      const booking = tx
        .insert(bookings)
        .values({
          shareToken: createShareToken(),
          clientId: input.clientId,
          photographerId: input.photographerId,
          startsAt: input.start.toJSDate(),
          endsAt: input.start.plus({ minutes: input.minutes }).toJSDate(),
          location: input.location,
          note: input.note,
          clientPhone: "+1 555 0100",
          status: input.cancelledByClient ? "cancelled" : "confirmed",
          acceptedAt: input.accepted ? new Date() : null,
          cancelledAt: input.cancelledByClient ? new Date() : null,
          cancelledBy: input.cancelledByClient ? "client" : null,
          ...price,
        })
        .returning()
        .get();

      if (input.review) {
        tx.insert(reviews)
          .values({ bookingId: booking.id, ...input.review })
          .run();
      }
      const payment = { bookingId: booking.id, amountCents: price.depositCents, cardLast4: "4242" };
      tx.insert(payments)
        .values({ ...payment, type: "deposit", providerRef: `mock_seed_dep_${booking.id}` })
        .run();
      if (input.cancelledByClient) {
        tx.insert(payments)
          .values({ ...payment, type: "refund", providerRef: `mock_seed_ref_${booking.id}` })
          .run();
      }
    };

    const withMarcus = { photographerId: marcus.id, rateCents: 15_000 };
    const withAna = { photographerId: ana.id, rateCents: 12_000 };

    // Completed and reviewed.
    addBooking({
      ...withMarcus,
      clientId: david.id,
      start: nextDay(MARCUS_ZONE, -14, EVERY_DAY).set({ hour: 15 }),
      minutes: 60,
      location: "High Line, New York",
      note: "Personal brand portraits, 1 person",
      accepted: true,
      review: { rating: 5, text: "On time, easy to work with, and great photos." },
    });
    // Completed, waiting for the client's review.
    addBooking({
      ...withMarcus,
      clientId: carla.id,
      start: nextDay(MARCUS_ZONE, -7, EVERY_DAY).set({ hour: 10 }),
      minutes: 60,
      location: "Bryant Park, New York",
      note: "Team headshots, 4 people",
      accepted: true,
    });
    // Within 24 hours: receives its reminder as soon as the server starts.
    addBooking({
      ...withMarcus,
      clientId: david.id,
      start: startingSoon(MARCUS_ZONE),
      minutes: 30,
      location: "Washington Square Park",
      note: "Headshot, 1 person",
      accepted: true,
    });
    // Tomorrow: always inside the 48-hour non-refundable window.
    addBooking({
      ...withMarcus,
      clientId: carla.id,
      start: nextDay(MARCUS_ZONE, 1, EVERY_DAY).set({ hour: 14 }),
      minutes: 90,
      location: "21 W 52nd St, New York",
      note: "Product launch event, about 30 guests",
      accepted: true,
    });
    // Awaiting the photographer's review.
    addBooking({
      ...withAna,
      clientId: carla.id,
      start: nextDay(ANA_ZONE, 5, WEEKDAYS).set({ hour: 11 }),
      minutes: 120,
      location: "Parque México, Condesa",
      note: "Family portraits, 5 people",
    });
    addBooking({
      ...withMarcus,
      clientId: david.id,
      start: nextDay(MARCUS_ZONE, 4, EVERY_DAY).set({ hour: 9 }),
      minutes: 60,
      location: "Brooklyn Bridge Park",
      note: "Engagement photos, 2 people",
    });
    addBooking({
      ...withMarcus,
      clientId: david.id,
      start: nextDay(MARCUS_ZONE, 10, EVERY_DAY).set({ hour: 16 }),
      minutes: 30,
      location: "Union Square",
      note: "Portrait, 1 person",
      cancelledByClient: true,
    });
  });
}

export async function seedIfEmpty(db: Db) {
  if (db.select({ id: users.id }).from(users).limit(1).get()) return;
  await seed(db);
  console.log("Seeded demo data");
}
