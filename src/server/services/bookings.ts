import { and, asc, eq, or, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import type { PublicUser } from "../../shared/auth";
import type { Booking, BookingInput, SharedBooking } from "../../shared/booking";
import { isInsideRefundWindow } from "../../shared/booking-rules";
import { availableActions, displayStatus, type BookingAction } from "../../shared/lifecycle";
import { priceSession } from "../../shared/pricing";
import type { Db } from "../db/client";
import { bookings, payments, photographerProfiles, reviews, users } from "../db/schema";
import { maskPhone } from "../domain/phone";
import { createShareToken } from "../domain/tokens";
import { HttpError } from "../http/errors";
import type { PaymentGateway } from "../payments/gateway";
import { deliver, queueBookingChanged, queueBookingCreated, type Outgoing } from "./notifications";
import { getOpenSlots, getPhotographer } from "./photographers";

const clients = alias(users, "client_users");
const photographers = alias(users, "photographer_users");

export function queryBookings(db: Db, where: SQL | undefined) {
  return db
    .select({
      booking: bookings,
      refundedCents: payments.amountCents,
      review: { rating: reviews.rating, text: reviews.text },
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
    .leftJoin(payments, and(eq(payments.bookingId, bookings.id), eq(payments.type, "refund")))
    .leftJoin(reviews, eq(reviews.bookingId, bookings.id))
    .where(where)
    .orderBy(asc(bookings.startsAt))
    .all();
}

type Row = ReturnType<typeof queryBookings>[number];

/** Lists fields explicitly so internal columns never leak into responses. */
export function toBooking({ booking, timezone, clientName, photographerName, refundedCents, review }: Row): Booking {
  return {
    refundedCents: refundedCents ?? 0,
    review,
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

/** Only the booking's client or photographer can reach it. Others get 404, revealing nothing. */
function findOwnRow(db: Db, id: number, userId: number) {
  const [row] = queryBookings(
    db,
    and(eq(bookings.id, id), or(eq(bookings.clientId, userId), eq(bookings.photographerId, userId))),
  );
  if (!row) throw new HttpError(404, "Booking not found");
  return row;
}

export const getBooking = (db: Db, id: number, userId: number) => toBooking(findOwnRow(db, id, userId));

export function listBookings(db: Db, user: PublicUser): Booking[] {
  const owner = user.role === "client" ? bookings.clientId : bookings.photographerId;
  return queryBookings(db, eq(owner, user.id)).map(toBooking);
}

export function getSharedBooking(db: Db, token: string, now = new Date()): SharedBooking {
  const [row] = queryBookings(db, eq(bookings.shareToken, token));
  if (!row) throw new HttpError(404, "Booking not found");
  const booking = toBooking(row);
  // Built field by field: anything not listed here stays private.
  return {
    status: displayStatus(booking, now),
    startsAt: booking.startsAt,
    endsAt: booking.endsAt,
    timezone: booking.timezone,
    location: booking.location,
    clientName: booking.clientName,
    photographerName: booking.photographerName,
    maskedPhone: maskPhone(booking.clientPhone),
  };
}

/**
 * Accept, decline or cancel. The state change and its emails are committed first, so of two
 * simultaneous requests only one can win, and only the winner asks for a refund.
 */
export async function changeBooking(
  db: Db,
  gateway: PaymentGateway,
  user: PublicUser,
  id: number,
  action: BookingAction,
  now = new Date(),
): Promise<Booking> {
  if (user.role === "client" && action !== "cancel") {
    throw new HttpError(403, "Your account cannot do this");
  }

  const { messages, refund } = db.transaction(
    (): { messages: Outgoing[]; refund: boolean } => {
      const row = findOwnRow(db, id, user.id);
      const booking = toBooking(row);
      if (!availableActions(booking, user.role, now).includes(action)) {
        throw new HttpError(409, "This booking can no longer be changed that way. Reload to see its current status.");
      }

      // A photographer backing out always refunds; a client only with enough notice (C8, C9).
      const refund =
        action !== "accept" && (user.role === "photographer" || !isInsideRefundWindow(row.booking.startsAt, now));

      db.update(bookings)
        .set(
          action === "accept"
            ? { acceptedAt: now }
            : { status: action === "decline" ? "declined" : "cancelled", cancelledAt: now, cancelledBy: user.role },
        )
        .where(eq(bookings.id, id))
        .run();

      return { messages: queueBookingChanged(db, booking, row, { action, by: user.role, refunded: refund }), refund };
    },
    { behavior: "immediate" },
  );
  deliver(messages);

  if (refund) await refundDeposit(db, gateway, id);
  return getBooking(db, id, user.id);
}

async function refundDeposit(db: Db, gateway: PaymentGateway, bookingId: number) {
  const deposit = db
    .select()
    .from(payments)
    .where(and(eq(payments.bookingId, bookingId), eq(payments.type, "deposit")))
    .get();
  if (!deposit) throw new Error(`Booking ${bookingId} has no deposit to refund`);

  const { providerRef } = await gateway.refund({
    providerRef: deposit.providerRef,
    amountCents: deposit.amountCents,
  });
  db.insert(payments)
    .values({ bookingId, type: "refund", amountCents: deposit.amountCents, providerRef, cardLast4: deposit.cardLast4 })
    .run();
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
    const { booking, messages } = db.transaction(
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
        return { booking, messages: queueBookingCreated(db, booking, row) };
      },
      { behavior: "immediate" },
    );
    deliver(messages);
    return booking;
  } catch (error) {
    await gateway.refund({ providerRef: charge.providerRef, amountCents: price.depositCents });
    throw error;
  }
}
