import type { AvailabilityWindow } from "../../../shared/photographer";

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** One row of the weekly hours editor. Times are "HH:MM", or "" while a field is empty. */
export type Day = { weekday: number; works: boolean; start: string; end: string };

const toMinute = (clock: string) => {
  const [hours, minutes] = clock.split(":").map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
};

export function toWindows(days: Day[]): { windows: AvailabilityWindow[] } | { error: string } {
  const working = days.filter((d) => d.works);
  // An empty field must never be read as midnight.
  const incomplete = working.find((d) => !d.start || !d.end);
  if (incomplete) return { error: `Enter a start and end time for ${WEEKDAYS[incomplete.weekday - 1]}` };

  return {
    windows: working.map((d) => ({
      weekday: d.weekday,
      startMinute: toMinute(d.start),
      // An end time of 00:00 means midnight at the end of the day (ASSUMPTIONS C18).
      endMinute: toMinute(d.end) || 24 * 60,
    })),
  };
}
