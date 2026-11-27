import { and, asc, eq, or, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import type { PublicUser } from "../../shared/auth";
import type { Booking, BookingInput } from "../../shared/booking";
import { priceSession } from "../../shared/pricing";
import type { Db } from "../db/client";
import { bookings, payments, photographerProfiles, users } from "../db/schema";
import { createShareToken } from "../domain/tokens";
import { HttpError } from "../http/errors";
import type { PaymentGateway } from "../payments/gateway";
import { queueBookingCreated } from "./notifications";
import { getOpenSlots, getPhotographer } from "./photographers";

const clients = alias(users, "client_users");
const photographers = alias(users, "photographer_users");

function queryBookings(db: Db, where: SQL | undefined) {
  return db
    .select({
      booking: bookings,
      timezone: photographerProfiles.timezone,
      clientName: clients.name,
      clientEmail: clients.email,
      photographerName: photographers.name,
      photographerEmail: photographers.email,
    })
    .from(bookings)
    .innerJoin(photographerProfiles, eq(photographerProfiles.userId, bookings.photographerId))
    .innerJoin(clients, eq(clients.id, bookings.clientId))
    .innerJoin(photographers, eq(photographers.id, bookings.photographerId))
    .where(where)
    .orderBy(asc(bookings.startsAt))
    .all();
}

type Row = ReturnType<typeof queryBookings>[number];

/** Lists fields explicitly so internal columns never leak into responses. */
function toBooking({ booking, timezone, clientName, photographerName }: Row): Booking {
  return {
    id: booking.id,
    shareToken: booking.shareToken,
    status: booking.status,
    startsAt: booking.startsAt.toISOString(),
    endsAt: booking.endsAt.toISOString(),
    timezone,
    location: booking.location,
    note: booking.note,
    clientName,
    clientPhone: booking.clientPhone,
    photographerName,
    totalCents: booking.totalCents,
    depositCents: booking.depositCents,
    acceptedAt: booking.acceptedAt?.toISOString() ?? null,
    cancelledBy: booking.cancelledBy,
  };
}

/** Only the booking's client or photographer can read it. Others get 404, revealing nothing. */
export function getBooking(db: Db, id: number, userId: number): Booking {
  const [row] = queryBookings(
    db,
    and(eq(bookings.id, id), or(eq(bookings.clientId, userId), eq(bookings.photographerId, userId))),
  );
  if (!row) throw new HttpError(404, "Booking not found");
  return toBooking(row);
}

/**
 * Charge first, then reserve the slot and record everything in one transaction.
 * If the reservation fails, the charge is refunded.
 */
export async function createBooking(
  db: Db,
  gateway: PaymentGateway,
  client: PublicUser,
  input: BookingInput,
  now = new Date(),
): Promise<Booking> {
  const { photographerId, lengthMinutes } = input;
  const startsAt = new Date(input.startsAt);

  const assertSlotOpen = () => {
    const open = getOpenSlots(db, photographerId, lengthMinutes, now);
    if (!open.some((day) => day.startTimes.includes(startsAt.toISOString()))) {
      throw new HttpError(409, "That time is no longer available. Choose another one.");
    }
  };

  // Never charge for a slot that is already gone.
  assertSlotOpen();

  const price = priceSession(getPhotographer(db, photographerId).hourlyRateCents, lengthMinutes);
  if (price.totalCents !== input.expectedTotalCents) {
    throw new HttpError(409, "The price has changed. Reload the page to see the new price.");
  }

  const card = { number: input.cardNumber, expiry: input.expiry, cvc: input.cvc };
  const charge = await gateway.charge({ amountCents: price.depositCents, card });
  if (!charge.ok) throw new HttpError(402, charge.reason);

  try {
    // better-sqlite3 is synchronous on one connection, so every query in here is part of
    // this transaction and no other request can book between the check and the insert.
    return db.transaction(
      () => {
        assertSlotOpen();
        const { id } = db
          .insert(bookings)
          .values({
            shareToken: createShareToken(),
            clientId: client.id,
            photographerId,
            startsAt,
            endsAt: new Date(startsAt.getTime() + lengthMinutes * 60 * 1000),
            location: input.location,
            note: input.note,
            clientPhone: input.phone,
            ...price,
          })
          .returning({ id: bookings.id })
          .get();
        db.insert(payments)
          .values({
            bookingId: id,
            type: "deposit",
            amountCents: price.depositCents,
            providerRef: charge.providerRef,
            cardLast4: input.cardNumber.slice(-4),
          })
          .run();

        const [row] = queryBookings(db, eq(bookings.id, id));
        if (!row) throw new Error(`Booking ${id} missing after insert`);
        const booking = toBooking(row);
        queueBookingCreated(db, booking, row);
        return booking;
      },
      { behavior: "immediate" },
    );
  } catch (error) {
    await gateway.refund({ providerRef: charge.providerRef, amountCents: price.depositCents });
    throw error;
  }
}
