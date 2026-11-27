import { and, eq, gt, isNull, lte } from "drizzle-orm";
import type { Db } from "../db/client";
import { bookings } from "../db/schema";
import { queryBookings, toBooking } from "./bookings";
import { deliver, queueReminder } from "./notifications";

const REMINDER_LEAD_MS = 24 * 60 * 60 * 1000;

/**
 * Queues the reminder for every confirmed booking starting within 24 hours. Marking the
 * booking and writing its messages share a transaction, so each reminder is sent once.
 */
export function sendDueReminders(db: Db, now = new Date()) {
  const messages = db.transaction(
    () => {
      const due = queryBookings(
        db,
        and(
          eq(bookings.status, "confirmed"),
          isNull(bookings.reminderSentAt),
          gt(bookings.startsAt, now),
          lte(bookings.startsAt, new Date(now.getTime() + REMINDER_LEAD_MS)),
        ),
      );
      return due.flatMap((row) => {
        db.update(bookings).set({ reminderSentAt: now }).where(eq(bookings.id, row.booking.id)).run();
        return queueReminder(db, toBooking(row), row);
      });
    },
    { behavior: "immediate" },
  );
  deliver(messages);
  return messages.length;
}
