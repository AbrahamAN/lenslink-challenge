import { DateTime } from "luxon";
import { describe, expect, it } from "vitest";
import { findOpenSlots } from "../src/server/domain/slots";

const ZONE = "America/New_York";
const local = (iso: string, zone = ZONE) => DateTime.fromISO(iso, { zone }).toJSDate();
const clock = (iso: string, zone = ZONE) => DateTime.fromISO(iso, { zone }).toFormat("HH:mm");

// 2027-01-04 is a Monday.
const mondayMorning = { weekday: 1, startMinute: 9 * 60, endMinute: 12 * 60 };
const base = {
  zone: ZONE,
  windows: [mondayMorning],
  blockedDates: [] as string[],
  busy: [] as { startsAt: Date; endsAt: Date }[],
  lengthMinutes: 60,
  now: local("2027-01-04T08:00"),
};

const timesOn = (date: string, query: Partial<typeof base> = {}) =>
  findOpenSlots({ ...base, ...query })
    .find((day) => day.date === date)
    ?.startTimes.map((iso) => clock(iso, query.zone ?? ZONE)) ?? [];

describe("findOpenSlots", () => {
  it("steps every 30 minutes and only offers sessions that fit the window", () => {
    expect(timesOn("2027-01-11")).toEqual(["09:00", "09:30", "10:00", "10:30", "11:00"]);
    expect(timesOn("2027-01-11", { lengthMinutes: 180 })).toEqual(["09:00"]);
    expect(timesOn("2027-01-11", { lengthMinutes: 240 })).toEqual([]);
  });

  it("counts steps from the window start", () => {
    const windows = [{ weekday: 1, startMinute: 9 * 60 + 15, endMinute: 11 * 60 + 15 }];
    expect(timesOn("2027-01-11", { windows })).toEqual(["09:15", "09:45", "10:15"]);
  });

  it("excludes overlaps but allows back-to-back sessions", () => {
    const busy = [{ startsAt: local("2027-01-11T10:00"), endsAt: local("2027-01-11T11:00") }];
    expect(timesOn("2027-01-11", { busy })).toEqual(["09:00", "11:00"]);
  });

  it("excludes blocked dates", () => {
    expect(timesOn("2027-01-11", { blockedDates: ["2027-01-11"] })).toEqual([]);
    expect(timesOn("2027-01-18", { blockedDates: ["2027-01-11"] })).not.toEqual([]);
  });

  it("requires 24 hours notice, inclusive", () => {
    expect(timesOn("2027-01-11", { now: local("2027-01-10T10:00") })).toEqual(["10:00", "10:30", "11:00"]);
  });

  it("stops at the 60-day horizon", () => {
    const dates = findOpenSlots(base).map((day) => day.date);
    expect(dates[0]).toBe("2027-01-11");
    expect(dates.at(-1)).toBe("2027-03-01");
    expect(dates).toHaveLength(8);
  });

  it("reports the photographer's local date even when UTC is on another day", () => {
    const zone = "Asia/Tokyo";
    const [day] = findOpenSlots({
      ...base,
      zone,
      windows: [{ weekday: 1, startMinute: 8 * 60, endMinute: 9 * 60 }],
      now: local("2027-01-04T00:00", zone),
    });
    expect(day).toEqual({ date: "2027-01-11", startTimes: ["2027-01-10T23:00:00.000Z"] });
  });

  describe("daylight saving", () => {
    const sundayNight = [{ weekday: 7, startMinute: 0, endMinute: 4 * 60 }];
    const query = { windows: sundayNight, lengthMinutes: 30 };

    it("skips local times that do not exist when clocks go forward", () => {
      const times = timesOn("2027-03-14", { ...query, now: local("2027-03-10T00:00") });
      expect(times).toEqual(["00:00", "00:30", "01:00", "01:30", "03:00", "03:30"]);
    });

    it("offers a repeated local time only once when clocks go back", () => {
      const times = timesOn("2027-11-07", { ...query, now: local("2027-11-03T00:00") });
      expect(times).toEqual(["00:00", "00:30", "01:00", "01:30", "02:00", "02:30", "03:00", "03:30"]);
    });

    it("keeps the same local opening time on both sides of the change", () => {
      const days = findOpenSlots({ ...base, now: local("2027-03-01T00:00") });
      const first = (date: string) => days.find((d) => d.date === date)?.startTimes[0];
      expect(first("2027-03-08")).toBe("2027-03-08T14:00:00.000Z");
      expect(first("2027-03-15")).toBe("2027-03-15T13:00:00.000Z");
    });
  });
});
