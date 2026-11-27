import { DateTime } from "luxon";
import { BOOKING_HORIZON_DAYS, MIN_NOTICE_HOURS, SLOT_STEP_MINUTES } from "../../shared/booking-rules";
import type { AvailabilityWindow, OpenDay } from "../../shared/photographer";

type SlotQuery = {
  zone: string;
  windows: AvailabilityWindow[];
  blockedDates: string[];
  /** Time ranges already taken by confirmed bookings. */
  busy: { startsAt: Date; endsAt: Date }[];
  lengthMinutes: number;
  now: Date;
};

/** The instant when the clock in `day`'s zone shows `minute` minutes past midnight. */
function atMinute(day: DateTime, minute: number) {
  if (minute === 24 * 60) return day.plus({ days: 1 });
  return day.set({ hour: Math.floor(minute / 60), minute: minute % 60 });
}

/**
 * The single source of truth for what can be booked. Availability is defined in the
 * photographer's local time; results are instants.
 */
export function findOpenSlots({ zone, windows, blockedDates, busy, lengthMinutes, now }: SlotQuery): OpenDay[] {
  const earliest = now.getTime() + MIN_NOTICE_HOURS * 60 * 60 * 1000;
  const today = DateTime.fromJSDate(now, { zone }).startOf("day");
  const days: OpenDay[] = [];

  for (let offset = 0; offset <= BOOKING_HORIZON_DAYS; offset++) {
    const day = today.plus({ days: offset });
    const date = day.toFormat("yyyy-MM-dd");
    const window = windows.find((w) => w.weekday === day.weekday);
    if (!window || blockedDates.includes(date)) continue;

    const windowEnd = atMinute(day, window.endMinute).toMillis();
    const startTimes: string[] = [];

    for (let minute = window.startMinute; minute < window.endMinute; minute += SLOT_STEP_MINUTES) {
      const local = atMinute(day, minute);
      // Clocks skipping forward for daylight saving make some local times not exist.
      if (local.hour * 60 + local.minute !== minute) continue;

      const start = local.toMillis();
      const end = start + lengthMinutes * 60 * 1000;
      if (start < earliest || end > windowEnd) continue;
      if (busy.some((b) => start < b.endsAt.getTime() && end > b.startsAt.getTime())) continue;

      startTimes.push(new Date(start).toISOString());
    }

    if (startTimes.length > 0) days.push({ date, startTimes });
  }

  return days;
}
