import { z } from "zod";
import type { BookingStatus, NotificationChannel, Role } from "./domain";
import type { DisplayStatus } from "./lifecycle";
import type { ReviewInput } from "./review";

const phone = z
  .string()
  .trim()
  .regex(/^\+?[\d\s().-]+$/, "Enter a valid phone number")
  .refine((value) => {
    const digits = value.replace(/\D/g, "").length;
    return digits >= 7 && digits <= 15;
  }, "Enter a valid phone number");

/** MM/YY. A card is valid through the last day of its expiry month. */
const isNotExpired = (value: string) => {
  const [month = 0, year = 0] = value.split("/").map(Number);
  return Date.now() < Date.UTC(2000 + year, month, 1);
};

/** What the client types into the booking form. */
export const bookingDetailsSchema = z.object({
  location: z.string().trim().min(1, "Enter the shoot location").max(200),
  note: z.string().trim().min(1, "Describe the shoot and how many people").max(500),
  phone,
  cardNumber: z
    .string()
    .transform((value) => value.replace(/\s/g, ""))
    .pipe(z.string().regex(/^\d{13,19}$/, "Enter a valid card number")),
  expiry: z
    .string()
    .trim()
    .regex(/^(0[1-9]|1[0-2])\/\d{2}$/, "Use MM/YY")
    .refine(isNotExpired, "This card has expired"),
  cvc: z.string().trim().regex(/^\d{3,4}$/, "Enter 3 or 4 digits"),
});

export const bookingSchema = bookingDetailsSchema.extend({
  photographerId: z.int().positive(),
  lengthMinutes: z.int().positive(),
  startsAt: z.iso.datetime("Choose a time"),
  /** The price the client saw. A mismatch means the rate changed, so nothing is charged. */
  expectedTotalCents: z.int().nonnegative(),
});

export type BookingInput = z.infer<typeof bookingSchema>;

/** A booking as returned to the two people involved in it. */
export type Booking = {
  id: number;
  shareToken: string;
  status: BookingStatus;
  startsAt: string;
  endsAt: string;
  /** The photographer's time zone, used to display the times. */
  timezone: string;
  location: string;
  note: string;
  clientName: string;
  clientPhone: string;
  photographerName: string;
  totalCents: number;
  depositCents: number;
  acceptedAt: string | null;
  cancelledBy: Role | null;
  /** 0 unless the deposit has been refunded. */
  refundedCents: number;
  review: ReviewInput | null;
};

/** Everything the public share link reveals (ASSUMPTIONS C2, C27). */
export type SharedBooking = Pick<
  Booking,
  "startsAt" | "endsAt" | "timezone" | "location" | "clientName" | "photographerName"
> & { status: DisplayStatus; maskedPhone: string };

/** A mocked email or SMS addressed to the logged-in user. */
export type Message = {
  id: number;
  channel: NotificationChannel;
  recipient: string;
  subject: string;
  body: string;
  createdAt: string;
};
