import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bookings } from "../src/server/db/schema";
import { buildCalendar } from "../src/server/domain/ics";
import { startTestServer } from "./helpers";

describe("buildCalendar", () => {
  const event = {
    uid: "booking-1@lenslink",
    startsAt: new Date("2027-01-04T15:30:00.000Z"),
    endsAt: new Date("2027-01-04T16:30:00.000Z"),
    summary: "Photo session: Zoë",
    location: "12 Main St, Austin; back door",
    description: `Line one\nEND:VEVENT\r\nBEGIN:VEVENT ${"é".repeat(100)}`,
  };
  const calendar = buildCalendar("Test", [event]);
  const unfolded = calendar.replace(/\r\n /g, "");

  it("writes UTC times and escapes text", () => {
    expect(unfolded).toContain("DTSTART:20270104T153000Z\r\nDTEND:20270104T163000Z");
    expect(unfolded).toContain("LOCATION:12 Main St\\, Austin\\; back door");
  });

  it("does not let user text add events", () => {
    expect(unfolded.match(/^BEGIN:VEVENT/gm)).toHaveLength(1);
  });

  it("folds lines at 75 bytes without breaking characters", () => {
    const longest = Math.max(...calendar.split("\r\n").map((line) => Buffer.byteLength(line)));
    expect(longest).toBeLessThanOrEqual(75);
    expect(unfolded).toContain("é".repeat(100));
  });
});

describe("calendar feed and reviews", () => {
  let server: Awaited<ReturnType<typeof startTestServer>>;
  let client: string;
  let photographer: string;
  let photographerId: number;
  let bookingId: number;

  const signUp = async (name: string, role: string) =>
    (
      await server.request("POST", "/api/auth/signup", {
        body: { name, email: `${role}-${name.split(" ")[0]}@example.com`, password: "test-password", role },
      })
    ).cookie;
  const call = (method: string, path: string, cookie = "", body?: unknown) =>
    server.request(method, `/api${path}`, { cookie, body });
  const review = (body: unknown = { rating: 4, text: "Lovely session" }, cookie = client) =>
    call("POST", `/bookings/${bookingId}/review`, cookie, body);
  /** Moves the booking into the past, as if the session had happened. */
  const complete = () =>
    server.db
      .update(bookings)
      .set({ startsAt: new Date(Date.now() - 2 * 3_600_000), endsAt: new Date(Date.now() - 3_600_000) })
      .run();
  const feed = async () => {
    const { body } = await call("POST", "/photographer/calendar", photographer);
    const url = server.baseUrl + body.path;
    const response = await fetch(url);
    return { path: body.path as string, type: response.headers.get("content-type"), text: await response.text() };
  };

  beforeEach(async () => {
    server = await startTestServer();
    photographer = await signUp("Pat Lens", "photographer");
    client = await signUp("Carla Gomez", "client");
    const profile = await call("PUT", "/photographer/profile", photographer, {
      bio: "Bio",
      city: "Austin",
      hourlyRate: 100,
      timezone: "America/Chicago",
      sessionLengths: [60],
    });
    photographerId = profile.body.profile.id;
    await call("PUT", "/photographer/availability", photographer, {
      windows: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, startMinute: 540, endMinute: 1020 })),
      blockedDates: [],
    });
    const slots = await call("GET", `/photographers/${photographerId}/slots?length=60`, client);
    const created = await call("POST", "/bookings", client, {
      photographerId,
      lengthMinutes: 60,
      startsAt: slots.body.days[5].startTimes[0],
      expectedTotalCents: 10_000,
      location: "Zilker Park",
      note: "Family of four",
      phone: "+1 555 010 9999",
      cardNumber: "4242424242424242",
      expiry: "12/40",
      cvc: "123",
    });
    bookingId = created.body.booking.id;
  });
  afterEach(() => server.close());

  it("serves a stable feed without login and without the phone number", async () => {
    const first = await feed();
    expect(first.type).toContain("text/calendar");
    expect(first.text).toContain("SUMMARY:Photo session: Carla Gomez");
    expect(first.text).toContain("LOCATION:Zilker Park");
    expect(first.text).not.toContain("9999");
    expect((await feed()).path).toBe(first.path);
  });

  it("drops cancelled bookings from the feed", async () => {
    await call("POST", `/bookings/${bookingId}/cancel`, client);
    expect((await feed()).text).not.toContain("BEGIN:VEVENT");
  });

  it("protects the feed address", async () => {
    expect((await call("POST", "/photographer/calendar", client)).status).toBe(403);
    expect((await call("GET", "/calendar/guess.ics")).status).toBe(404);
    const profile = await call("GET", `/photographers/${photographerId}`, client);
    expect(JSON.stringify(profile.body)).not.toContain("calendarToken");
  });

  it("keeps the feed address when the profile is edited", async () => {
    const before = (await feed()).path;
    await call("PUT", "/photographer/profile", photographer, {
      bio: "New bio",
      city: "Austin",
      hourlyRate: 100,
      timezone: "America/Chicago",
      sessionLengths: [60],
    });
    expect((await feed()).path).toBe(before);
  });

  it("allows a review only after the session", async () => {
    expect((await review()).status).toBe(409);
    complete();
    expect((await review()).body.booking.review).toEqual({ rating: 4, text: "Lovely session" });
  });

  it("allows one review, from the booking's client only", async () => {
    complete();
    expect((await review(undefined, photographer)).status).toBe(403);
    expect((await review(undefined, await signUp("Sam Other", "client"))).status).toBe(404);
    expect((await review()).status).toBe(201);
    expect((await review()).status).toBe(409);
  });

  it.each([
    [{ rating: 0, text: "x" }],
    [{ rating: 6, text: "x" }],
    [{ rating: 4.5, text: "x" }],
    [{ text: "x" }],
    [{ rating: 5, text: " " }],
    [{ rating: 5, text: "x".repeat(501) }],
  ])("rejects the review %j", async (body) => {
    complete();
    expect((await review(body)).status).toBe(400);
  });

  it("shows the average and the reviewer's first name only", async () => {
    complete();
    await review();
    const list = await call("GET", "/photographers", client);
    expect(list.body.photographers[0].rating).toEqual({ average: 4, count: 1 });
    const { body } = await call("GET", `/photographers/${photographerId}/reviews`, client);
    expect(body.reviews).toMatchObject([{ rating: 4, reviewerName: "Carla" }]);
    expect(JSON.stringify(body)).not.toContain("Gomez");
  });
});
