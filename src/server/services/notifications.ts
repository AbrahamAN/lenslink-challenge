import { DateTime } from "luxon";
import type { Booking } from "../../shared/booking";
import type { Db } from "../db/client";
import { notifications } from "../db/schema";

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

const when = (booking: Booking) =>
  `${DateTime.fromISO(booking.startsAt, { zone: booking.timezone })
    .setLocale("en-US")
    .toFormat("cccc, LLLL d yyyy 'at' h:mm a")} (${booking.timezone})`;

export type Recipients = { clientEmail: string; photographerEmail: string };

/**
 * Mock email provider: messages are written to an outbox table instead of being sent.
 * Call it inside the booking's transaction, so a booking never exists without its emails.
 */
export function queueBookingCreated(db: Db, booking: Booking, to: Recipients) {
  const details = `${when(booking)}\nLocation: ${booking.location}\nNote: ${booking.note}`;
  const messages = [
    {
      recipient: to.clientEmail,
      subject: `Booking confirmed with ${booking.photographerName}`,
      body: `${details}\nDeposit paid: ${money(booking.depositCents)}. Balance due after the shoot: ${money(booking.totalCents - booking.depositCents)}.`,
    },
    {
      recipient: to.photographerEmail,
      subject: `New booking from ${booking.clientName}`,
      body: `${details}\nPlease accept or decline it from your dashboard.`,
    },
  ];

  db.insert(notifications)
    .values(messages.map((message) => ({ bookingId: booking.id, channel: "email" as const, ...message })))
    .run();
  return messages;
}
