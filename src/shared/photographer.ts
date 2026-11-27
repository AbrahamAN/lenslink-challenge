import { IANAZone } from "luxon";
import { z } from "zod";

export const SESSION_LENGTHS = [30, 60, 90, 120, 180, 240] as const;

const profileFields = {
  bio: z.string().trim().min(1, "Write a short bio").max(1000),
  city: z.string().trim().min(1, "Enter your city").max(80),
  /** Dollars, as typed. Stored as integer cents. */
  hourlyRate: z.coerce
    .number("Enter your hourly rate")
    .positive("Enter an amount above 0")
    .max(10_000, "The maximum is 10,000")
    .multipleOf(0.01, "Use at most 2 decimals"),
  timezone: z.string().refine((value) => IANAZone.isValidZone(value), "Choose a valid time zone"),
  sessionLengths: z
    .array(z.coerce.number().refine((n) => (SESSION_LENGTHS as readonly number[]).includes(n), "Unsupported length"))
    .min(1, "Choose at least one session length")
    .transform((lengths) => [...new Set(lengths)].sort((a, b) => a - b)),
};

export const profileSchema = z.object(profileFields);

const windowSchema = z
  .object({
    /** ISO weekday: 1 = Monday, 7 = Sunday. */
    weekday: z.int().min(1).max(7),
    startMinute: z.int().min(0).max(1439),
    endMinute: z.int().min(1).max(1440),
  })
  .refine((w) => w.startMinute < w.endMinute, "Each end time must be after its start time");

const unique = <T>(values: T[]) => new Set(values).size === values.length;

export const availabilitySchema = z.object({
  windows: z
    .array(windowSchema)
    .max(7)
    .refine((windows) => unique(windows.map((w) => w.weekday)), "Only one time window per weekday"),
  blockedDates: z
    .array(z.iso.date("Use a valid date"))
    .max(366)
    .refine(unique, "A date is listed twice"),
});

export type ProfileInput = z.infer<typeof profileSchema>;
export type Availability = z.infer<typeof availabilitySchema>;
export type AvailabilityWindow = Availability["windows"][number];

export type Photographer = {
  id: number;
  name: string;
  bio: string;
  city: string;
  hourlyRateCents: number;
  timezone: string;
  sessionLengths: number[];
  /** null until the first review. */
  rating: { average: number; count: number } | null;
};

/** A local calendar date and its bookable start times as UTC ISO strings. */
export type OpenDay = { date: string; startTimes: string[] };
