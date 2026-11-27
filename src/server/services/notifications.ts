import { and, desc, eq, or } from "drizzle-orm";
import { DateTime } from "luxon";
import type { PublicUser } from "../../shared/auth";
import type { Booking, Message } from "../../shared/booking";
import { REFUND_WINDOW_HOURS } from "../../shared/booking-rules";
import type { Role } from "../../shared/domain";
import type { BookingAction } from "../../shared/lifecycle";
import { APP_URL } from "../config";
import type { Db } from "../db/client";
import { bookings, notifications } from "../db/schema";

/*
 * Mock email and SMS provider. Messages are written to an outbox table inside the same
 * transaction as the change they describe, then "delivered" to the console after commit.
 */

export type Outgoing = Pick<Message, "channel" | "recipient" | "subject" | "body">;
export type Recipients = { clientEmail: string; photographerEmail: string };

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

const details = (booking: Booking) => {
  const when = DateTime.fromISO(booking.startsAt, { zone: booking.timezone })
    .setLocale("en-US")
    .toFormat("cccc, LLLL d yyyy 'at' h:mm a");
  return `${when} (${booking.timezone})\nLocation: ${booking.location}\nNote: ${booking.note}\nShare link: ${APP_URL}/booking/${booking.shareToken}`;
};

function queue(db: Db, bookingId: number, messages: Outgoing[]) {
  db.insert(notifications)
    .values(messages.map((message) => ({ bookingId, ...message })))
    .run();
  return messages;
}

/** One email to each party about the same booking. */
function queueEmails(
  db: Db,
  booking: Booking,
  to: Recipients,
  client: { subject: string; text: string },
  photographer: { subject: string; text: string },
) {
  const email = (recipient: string, { subject, text }: { subject: string; text: string }): Outgoing => ({
    channel: "email",
    recipient,
    subject,
    body: `${text}\n\n${details(booking)}`,
  });
  return queue(db, booking.id, [email(to.clientEmail, client), email(to.photographerEmail, photographer)]);
}

export function queueBookingCreated(db: Db, booking: Booking, to: Recipients) {
  const balance = booking.totalCents - booking.depositCents;
  return queueEmails(
    db,
    booking,
    to,
    {
      subject: `Booking confirmed with ${booking.photographerName}`,
      text: `Deposit paid: ${money(booking.depositCents)}. Balance due after the shoot: ${money(balance)}.`,
    },
    {
      subject: `New booking from ${booking.clientName}`,
      text: "Please accept or decline it from your dashboard.",
    },
  );
}

export function queueBookingChanged(
  db: Db,
  booking: Booking,
  to: Recipients,
  change: { action: BookingAction; by: Role; refunded: boolean },
) {
  const { photographerName, clientName } = booking;

  if (change.action === "accept") {
    return queueEmails(
      db,
      booking,
      to,
      { subject: `${photographerName} accepted your booking`, text: "Your session is on." },
      { subject: `You accepted ${clientName}'s booking`, text: "It stays on your calendar." },
    );
  }

  const deposit = money(booking.depositCents);
  const outcome = change.refunded
    ? `The deposit of ${deposit} will be refunded in full.`
    : `The deposit of ${deposit} is not refunded because the session was less than ${REFUND_WINDOW_HOURS} hours away.`;
  const verb = change.action === "decline" ? "declined" : "cancelled";
  const actor = change.by === "client" ? clientName : photographerName;
  const subject = `Booking ${verb} by ${actor}`;
  return queueEmails(db, booking, to, { subject, text: outcome }, { subject, text: outcome });
}

/** Email to both parties, plus an SMS to the client. */
export function queueReminder(db: Db, booking: Booking, to: Recipients) {
  const subject = "Reminder: your session is within 24 hours";
  const emails = queueEmails(
    db,
    booking,
    to,
    { subject, text: `Session with ${booking.photographerName}.` },
    { subject, text: `Session with ${booking.clientName}, ${booking.clientPhone}.` },
  );
  const sms = queue(db, booking.id, [
    {
      channel: "sms",
      recipient: booking.clientPhone,
      subject,
      body: `Lenslink reminder: your session with ${booking.photographerName} is within 24 hours. ${APP_URL}/booking/${booking.shareToken}`,
    },
  ]);
  return [...emails, ...sms];
}

export function deliver(messages: Outgoing[]) {
  if (process.env.NODE_ENV === "test") return;
  for (const m of messages) console.log(`[mock ${m.channel}] to ${m.recipient}: ${m.subject}`);
}

/** Newest first. Emails are matched by address, texts by the booking's client. */
export function listMessages(db: Db, user: PublicUser): Message[] {
  return db
    .select({ message: notifications })
    .from(notifications)
    .innerJoin(bookings, eq(bookings.id, notifications.bookingId))
    .where(
      or(
        and(eq(notifications.channel, "email"), eq(notifications.recipient, user.email)),
        and(eq(notifications.channel, "sms"), eq(bookings.clientId, user.id)),
      ),
    )
    .orderBy(desc(notifications.createdAt), desc(notifications.id))
    .all()
    .map(({ message: { bookingId: _, createdAt, ...message } }) => ({
      ...message,
      createdAt: createdAt.toISOString(),
    }));
}
