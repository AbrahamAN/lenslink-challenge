import type { BookingStatus, Role } from "./domain";

export const BOOKING_ACTIONS = ["accept", "decline", "cancel"] as const;
export type BookingAction = (typeof BOOKING_ACTIONS)[number];

export type DisplayStatus = "upcoming" | "completed" | "cancelled" | "declined";

type State = { status: BookingStatus; startsAt: string; endsAt: string; acceptedAt: string | null };

export function displayStatus({ status, endsAt }: State, now = new Date()): DisplayStatus {
  if (status !== "confirmed") return status;
  return new Date(endsAt) <= now ? "completed" : "upcoming";
}

/**
 * What a user may do with their booking right now (ASSUMPTIONS C8, C9, C25).
 * The server enforces this; the UI uses the same function to decide which buttons to show.
 */
export function availableActions(booking: State, role: Role, now = new Date()): BookingAction[] {
  if (booking.status !== "confirmed" || new Date(booking.startsAt) <= now) return [];
  if (role === "client") return ["cancel"];
  return booking.acceptedAt ? ["cancel"] : ["accept", "decline"];
}
