import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bookings, notifications, payments } from "../src/server/db/schema";
import { mockGateway, TEST_CARDS, type PaymentGateway } from "../src/server/payments/gateway";
import { priceSession } from "../src/shared/pricing";
import { startTestServer } from "./helpers";

const everyDay = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, startMinute: 540, endMinute: 1020 }));

describe("priceSession", () => {
  it("takes a 30% deposit in whole cents", () => {
    expect(priceSession(12_000, 120)).toEqual({ totalCents: 24_000, depositCents: 7200 });
    expect(priceSession(9999, 90)).toEqual({ totalCents: 14_999, depositCents: 4500 });
    expect(priceSession(1, 30).depositCents).toBe(1);
  });
});

describe("booking", () => {
  const charge = vi.fn<PaymentGateway["charge"]>();
  const refund = vi.fn<PaymentGateway["refund"]>();
  let server: Awaited<ReturnType<typeof startTestServer>>;
  let client: string;
  let photographer: string;
  let photographerId: number;
  let startsAt: string;

  const signUp = async (email: string, role: string) =>
    server.request("POST", "/api/auth/signup", {
      body: { name: email.split("@")[0], email, password: "test-password", role },
    });
  const openTimes = async () => {
    const response = await server.request("GET", `/api/photographers/${photographerId}/slots?length=60`, {
      cookie: client,
    });
    return response.body.days.flatMap((day: { startTimes: string[] }) => day.startTimes) as string[];
  };
  const request = (overrides: object = {}) => ({
    photographerId,
    lengthMinutes: 60,
    startsAt,
    expectedTotalCents: 10_000,
    location: "Zilker Park",
    note: "Family of four",
    phone: "+1 (555) 010-9999",
    cardNumber: "4242 4242 4242 4242",
    expiry: "12/40",
    cvc: "123",
    ...overrides,
  });
  const book = (overrides: object = {}, cookie = client) =>
    server.request("POST", "/api/bookings", { body: request(overrides), cookie });
  const count = () => ({
    bookings: server.db.select().from(bookings).all().length,
    payments: server.db.select().from(payments).all().length,
    notifications: server.db.select().from(notifications).all().length,
  });
  const nothing = { bookings: 0, payments: 0, notifications: 0 };

  beforeEach(async () => {
    charge.mockReset().mockImplementation(mockGateway.charge);
    refund.mockReset().mockImplementation(mockGateway.refund);
    server = await startTestServer({ charge, refund });
    photographer = (await signUp("photographer@example.com", "photographer")).cookie;
    client = (await signUp("client@example.com", "client")).cookie;
    const profile = await server.request("PUT", "/api/photographer/profile", {
      cookie: photographer,
      body: { bio: "Bio", city: "Austin", hourlyRate: 100, timezone: "America/Chicago", sessionLengths: [60, 120] },
    });
    photographerId = profile.body.profile.id;
    await server.request("PUT", "/api/photographer/availability", {
      cookie: photographer,
      body: { windows: everyDay, blockedDates: [] },
    });
    startsAt = (await openTimes())[0] ?? "";
  });
  afterEach(() => server.close());

  it("confirms at once, charges 30%, emails both parties and takes the slot", async () => {
    const response = await book();
    expect(response.status).toBe(201);
    expect(response.body.booking).toMatchObject({
      status: "confirmed",
      acceptedAt: null,
      totalCents: 10_000,
      depositCents: 3000,
    });
    expect(charge).toHaveBeenCalledWith(expect.objectContaining({ amountCents: 3000 }));
    expect(count()).toEqual({ bookings: 1, payments: 1, notifications: 2 });
    expect(server.db.select().from(notifications).all().map((n) => n.recipient).sort()).toEqual([
      "client@example.com",
      "photographer@example.com",
    ]);
    expect(await openTimes()).not.toContain(startsAt);
  });

  it("keeps only the last 4 card digits", async () => {
    await book();
    expect(server.db.select().from(payments).get()?.cardLast4).toBe("4242");
    const everything = [bookings, payments, notifications].map((table) => server.db.select().from(table).all());
    expect(JSON.stringify(everything)).not.toContain(TEST_CARDS.success);
  });

  it.each([
    ["a declined card", TEST_CARDS.declined],
    ["a card that is not a test card", "5555555555554444"],
  ])("books nothing with %s", async (_label, cardNumber) => {
    expect((await book({ cardNumber })).status).toBe(402);
    expect(count()).toEqual(nothing);
    expect(await openTimes()).toContain(startsAt);
  });

  it.each([
    ["no location", { location: " " }],
    ["no note", { note: "" }],
    ["a bad phone", { phone: "call me" }],
    ["an expired card", { expiry: "01/20" }],
    ["a malformed time", { startsAt: "tomorrow" }],
  ])("rejects %s without charging", async (_label, overrides) => {
    expect((await book(overrides)).status).toBe(400);
    expect(charge).not.toHaveBeenCalled();
  });

  it.each([
    ["in the past", "2020-01-06T15:00:00.000Z"],
    ["not on a slot boundary", "off-grid"],
  ])("rejects a time %s without charging", async (_label, value) => {
    const time = value === "off-grid" ? new Date(Date.parse(startsAt) + 5 * 60 * 1000).toISOString() : value;
    expect((await book({ startsAt: time })).status).toBe(409);
    expect(charge).not.toHaveBeenCalled();
  });

  it("rejects a taken or overlapping time without charging again", async () => {
    await book();
    const halfHourLater = new Date(Date.parse(startsAt) + 30 * 60 * 1000).toISOString();
    expect((await book()).status).toBe(409);
    expect((await book({ startsAt: halfHourLater })).status).toBe(409);
    expect(charge).toHaveBeenCalledTimes(1);
  });

  it("refunds the charge if someone else takes the slot during payment", async () => {
    const rival = (await signUp("rival@example.com", "client")).cookie;
    let rivalStatus = 0;
    charge.mockImplementationOnce(async (input) => {
      // The rival books the same time while our payment is still in progress.
      rivalStatus = (await book({}, rival)).status;
      return mockGateway.charge(input);
    });

    const response = await book();
    expect(rivalStatus).toBe(201);
    expect(response.status).toBe(409);
    expect(refund).toHaveBeenCalledTimes(1);
    expect(count()).toEqual({ bookings: 1, payments: 1, notifications: 2 });
  });

  it("does not charge if the price changed since the client saw it", async () => {
    expect((await book({ expectedTotalCents: 9000 })).status).toBe(409);
    expect(charge).not.toHaveBeenCalled();
  });

  it("lets only clients book", async () => {
    expect((await book({}, photographer)).status).toBe(403);
    expect((await book({}, "")).status).toBe(401);
  });

  it("shows a booking only to its client and photographer", async () => {
    const { id } = (await book()).body.booking;
    const stranger = (await signUp("stranger@example.com", "client")).cookie;
    const read = async (cookie: string) => (await server.request("GET", `/api/bookings/${id}`, { cookie })).status;

    expect(await read(client)).toBe(200);
    expect(await read(photographer)).toBe(200);
    expect(await read(stranger)).toBe(404);
    expect(await read("")).toBe(401);
  });
});
