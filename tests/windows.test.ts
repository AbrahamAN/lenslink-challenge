import { describe, expect, it } from "vitest";
import { toWindows } from "../src/client/pages/setup/windows";

const monday = { weekday: 1, works: true, start: "09:00", end: "17:00" };

describe("toWindows", () => {
  it("converts working days and skips the rest", () => {
    const days = [monday, { weekday: 2, works: false, start: "", end: "" }];
    expect(toWindows(days)).toEqual({ windows: [{ weekday: 1, startMinute: 540, endMinute: 1020 }] });
  });

  it("reads an end time of 00:00 as the end of the day", () => {
    expect(toWindows([{ ...monday, end: "00:00" }])).toMatchObject({ windows: [{ endMinute: 1440 }] });
  });

  // Regression: an empty end time used to be saved as midnight.
  it.each(["start", "end"])("rejects an empty %s time", (field) => {
    expect(toWindows([{ ...monday, [field]: "" }])).toEqual({ error: "Enter a start and end time for Monday" });
  });
});
