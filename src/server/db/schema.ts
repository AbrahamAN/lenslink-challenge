import { sql } from "drizzle-orm";
import { check, index, integer, primaryKey, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";
import { BOOKING_STATUSES, NOTIFICATION_CHANNELS, PAYMENT_TYPES, ROLES } from "../../shared/domain";

const timestamp = (name: string) => integer(name, { mode: "timestamp_ms" });
const createdAt = () =>
  timestamp("created_at")
    .notNull()
    .$defaultFn(() => new Date());

/** SQLite has no enum type, so allowed values are enforced with CHECK constraints. */
const oneOf = (column: string, values: readonly string[]) =>
  sql.raw(`${column} in (${values.map((value) => `'${value}'`).join(", ")})`);

export const users = sqliteTable(
  "users",
  {
    id: integer("id").primaryKey(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    role: text("role", { enum: ROLES }).notNull(),
    name: text("name").notNull(),
    createdAt: createdAt(),
  },
  () => [check("users_role_check", oneOf("role", ROLES))],
);

export const sessions = sqliteTable("sessions", {
  // Only a hash is stored, so a leaked database does not leak usable sessions.
  tokenHash: text("token_hash").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
});

export const photographerProfiles = sqliteTable(
  "photographer_profiles",
  {
    userId: integer("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    bio: text("bio").notNull(),
    city: text("city").notNull(),
    hourlyRateCents: integer("hourly_rate_cents").notNull(),
    timezone: text("timezone").notNull(),
    /** Secret part of the calendar feed address, created when first requested. */
    calendarToken: text("calendar_token").unique(),
  },
  () => [check("profiles_rate_check", sql.raw("hourly_rate_cents > 0"))],
);

const photographerId = () =>
  integer("photographer_id")
    .notNull()
    .references(() => photographerProfiles.userId, { onDelete: "cascade" });

export const sessionLengths = sqliteTable(
  "session_lengths",
  {
    photographerId: photographerId(),
    minutes: integer("minutes").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.photographerId, t.minutes] }),
    check("session_lengths_minutes_check", sql.raw("minutes > 0")),
  ],
);

export const weeklyAvailability = sqliteTable(
  "weekly_availability",
  {
    photographerId: photographerId(),
    /** ISO weekday: 1 = Monday, 7 = Sunday. */
    weekday: integer("weekday").notNull(),
    /** Minutes after local midnight in the photographer's time zone. */
    startMinute: integer("start_minute").notNull(),
    endMinute: integer("end_minute").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.photographerId, t.weekday] }),
    check("availability_weekday_check", sql.raw("weekday between 1 and 7")),
    check("availability_window_check", sql.raw("start_minute >= 0 and end_minute <= 1440 and start_minute < end_minute")),
  ],
);

export const blockedDates = sqliteTable(
  "blocked_dates",
  {
    photographerId: photographerId(),
    /** Local calendar date, YYYY-MM-DD. */
    date: text("date").notNull(),
  },
  (t) => [primaryKey({ columns: [t.photographerId, t.date] })],
);

export const bookings = sqliteTable(
  "bookings",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    shareToken: text("share_token").notNull().unique(),
    clientId: integer("client_id")
      .notNull()
      .references(() => users.id),
    photographerId: integer("photographer_id")
      .notNull()
      .references(() => photographerProfiles.userId),
    startsAt: timestamp("starts_at").notNull(),
    endsAt: timestamp("ends_at").notNull(),
    location: text("location").notNull(),
    note: text("note").notNull(),
    clientPhone: text("client_phone").notNull(),
    status: text("status", { enum: BOOKING_STATUSES }).notNull().default("confirmed"),
    acceptedAt: timestamp("accepted_at"),
    cancelledAt: timestamp("cancelled_at"),
    cancelledBy: text("cancelled_by", { enum: ROLES }),
    // Prices are copied onto the booking so later rate changes do not rewrite history.
    totalCents: integer("total_cents").notNull(),
    depositCents: integer("deposit_cents").notNull(),
    reminderSentAt: timestamp("reminder_sent_at"),
    createdAt: createdAt(),
  },
  (t) => [
    index("bookings_photographer_start_idx").on(t.photographerId, t.startsAt),
    index("bookings_client_start_idx").on(t.clientId, t.startsAt),
    check("bookings_status_check", oneOf("status", BOOKING_STATUSES)),
    check("bookings_time_check", sql.raw("ends_at > starts_at")),
    check("bookings_amount_check", sql.raw("deposit_cents >= 0 and deposit_cents <= total_cents")),
  ],
);

export const payments = sqliteTable(
  "payments",
  {
    id: integer("id").primaryKey(),
    bookingId: integer("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    type: text("type", { enum: PAYMENT_TYPES }).notNull(),
    amountCents: integer("amount_cents").notNull(),
    providerRef: text("provider_ref").notNull(),
    cardLast4: text("card_last4").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    // At most one deposit and one refund per booking, even if a request is repeated.
    unique("payments_booking_type_unique").on(t.bookingId, t.type),
    check("payments_type_check", oneOf("type", PAYMENT_TYPES)),
    check("payments_amount_check", sql.raw("amount_cents > 0")),
  ],
);

export const reviews = sqliteTable(
  "reviews",
  {
    // The booking is the key, so a session can be reviewed only once.
    bookingId: integer("booking_id")
      .primaryKey()
      .references(() => bookings.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(),
    text: text("text").notNull(),
    createdAt: createdAt(),
  },
  () => [check("reviews_rating_check", sql.raw("rating between 1 and 5"))],
);

/** Outbox for the mocked email and SMS providers. */
export const notifications = sqliteTable(
  "notifications",
  {
    id: integer("id").primaryKey(),
    bookingId: integer("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    channel: text("channel", { enum: NOTIFICATION_CHANNELS }).notNull(),
    recipient: text("recipient").notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    createdAt: createdAt(),
  },
  () => [check("notifications_channel_check", oneOf("channel", NOTIFICATION_CHANNELS))],
);
