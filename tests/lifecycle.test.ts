import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bookings, notifications, payments } from "../src/server/db/schema";
import { mockGateway, type PaymentGateway } from "../src/server/payments/gateway";
import { changeBooking } from "../src/server/services/bookings";
import { sendDueReminders } from "../src/server/services/reminders";
import { displayStatus } from "../src/shared/lifecycle";
import { startTestServer } from "./helpers";

const HOUR = 60 * 60 * 1000;
const PHONE = "+1 (555) 010-9999";
const everyDay = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, startMinute: 540, endMinute: 1020 }));

describe("booking lifecycle", () => {
  const refund = vi.fn<PaymentGateway["refund"]>();
  let server: Awaited<ReturnType<typeof startTestServer>>;
  let client: { cookie: string; user: Parameters<typeof changeBooking>[2] };
  let photographer: typeof client;
  let booking: { id: number; startsAt: string; shareToken: string };

  const signUp = async (email: string, role: string) => {
    const response = await server.request("POST", "/api/auth/signup", {
      body: { name: email.split("@")[0], email, password: "test-password", role },
    });
    return { cookie: response.cookie, user: response.body.user };
  };
  const get = (path: string, cookie = "") => server.request("GET", `/api${path}`, { cookie });
  const act = (action: string, who = client) =>
    server.request("POST", `/api/bookings/${booking.id}/${action}`, { cookie: who.cookie });
  /** Calls the service with a chosen clock, to test time boundaries exactly. */
  const cancelAt = (hoursBefore: number, extraMs = 0, who = client) =>
    changeBooking(
      server.db,
      { ...mockGateway, refund },
      who.user,
      booking.id,
      "cancel",
      new Date(Date.parse(booking.startsAt) - hoursBefore * HOUR + extraMs),
    );
  const subjects = () => server.db.select().from(notifications).all().map((n) => n.subject);
  const refunds = () => server.db.select().from(payments).all().filter((p) => p.type === "refund");

  beforeEach(async () => {
    refund.mockReset().mockImplementation(mockGateway.refund);
    server = await startTestServer({ ...mockGateway, refund });
    photographer = await signUp("photographer@example.com", "photographer");
    client = await signUp("client@example.com", "client");
    const profile = await server.request("PUT", "/api/photographer/profile", {
      cookie: photographer.cookie,
      body: { bio: "Bio", city: "Austin", hourlyRate: 100, timezone: "America/Chicago", sessionLengths: [60] },
    });
    await server.request("PUT", "/api/photographer/availability", {
      cookie: photographer.cookie,
      body: { windows: everyDay, blockedDates: [] },
    });
    const slots = await get(`/photographers/${profile.body.profile.id}/slots?length=60`, client.cookie);
    const created = await server.request("POST", "/api/bookings", {
      cookie: client.cookie,
      body: {
        photographerId: profile.body.profile.id,
        lengthMinutes: 60,
        // Several days ahead, so it is outside the 48-hour window.
        startsAt: slots.body.days[5].startTimes[0],
        expectedTotalCents: 10_000,
        location: "Zilker Park",
        note: "Private note",
        phone: PHONE,
        cardNumber: "4242424242424242",
        expiry: "12/40",
        cvc: "123",
      },
    });
    booking = created.body.booking;
  });
  afterEach(() => server.close());

  it("accepts once, emails both parties and keeps the deposit", async () => {
    const accepted = await act("accept", photographer);
    expect(accepted.body.booking).toMatchObject({ status: "confirmed", refundedCents: 0 });
    expect(accepted.body.booking.acceptedAt).not.toBeNull();
    expect(subjects()).toHaveLength(4);
    expect((await act("accept", photographer)).status).toBe(409);
  });

  it("declines with a full refund and frees the time", async () => {
    const declined = await act("decline", photographer);
    expect(declined.body.booking).toMatchObject({ status: "declined", refundedCents: 3000 });
    expect(subjects().filter((s) => s.startsWith("Booking declined"))).toHaveLength(2);
    const id = server.db.select().from(bookings).get()?.photographerId;
    const slots = await get(`/photographers/${id}/slots?length=60`, client.cookie);
    expect(slots.body.days.flatMap((d: { startTimes: string[] }) => d.startTimes)).toContain(booking.startsAt);
  });

  it("offers decline before accepting and cancel after", async () => {
    expect((await act("cancel", photographer)).status).toBe(409);
    await act("accept", photographer);
    expect((await act("decline", photographer)).status).toBe(409);
    expect((await act("cancel", photographer)).body.booking).toMatchObject({
      status: "cancelled",
      cancelledBy: "photographer",
      refundedCents: 3000,
    });
  });

  it("refunds a client who cancels exactly 48 hours ahead", async () => {
    expect(await cancelAt(48)).toMatchObject({ status: "cancelled", cancelledBy: "client", refundedCents: 3000 });
  });

  it("keeps the deposit one millisecond inside 48 hours", async () => {
    expect(await cancelAt(48, 1)).toMatchObject({ status: "cancelled", refundedCents: 0 });
    expect(refund).not.toHaveBeenCalled();
    expect(refunds()).toHaveLength(0);
    expect(server.db.select().from(notifications).all().at(-1)?.body).toContain("is not refunded");
  });

  it("refunds a photographer cancellation even at the last minute", async () => {
    await act("accept", photographer);
    expect(await cancelAt(1, 0, photographer)).toMatchObject({ refundedCents: 3000 });
  });

  it("allows no changes once the session has started", async () => {
    await expect(cancelAt(0)).rejects.toMatchObject({ status: 409 });
    expect(refund).not.toHaveBeenCalled();
  });

  it("lets only one of two simultaneous changes win, with one refund", async () => {
    const results = await Promise.all([act("cancel"), act("decline", photographer)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(refund).toHaveBeenCalledTimes(1);
    expect(refunds()).toHaveLength(1);
  });

  it("enforces who may change and read a booking", async () => {
    const stranger = await signUp("stranger@example.com", "client");
    expect((await act("accept")).status).toBe(403);
    expect((await act("cancel", stranger)).status).toBe(404);
    expect((await act("cancel", { ...client, cookie: "" })).status).toBe(401);
    expect((await act("erase")).status).toBe(400);
    expect((await get("/bookings", stranger.cookie)).body.bookings).toEqual([]);
    expect((await get("/bookings", photographer.cookie)).body.bookings).toHaveLength(1);
  });

  it("shares only the public details, with no login", async () => {
    const shared = await get(`/shared/${booking.shareToken}`);
    expect(shared.status).toBe(200);
    expect(Object.keys(shared.body.booking).sort()).toEqual([
      "clientName",
      "endsAt",
      "location",
      "maskedPhone",
      "photographerName",
      "startsAt",
      "status",
      "timezone",
    ]);
    expect(shared.body.booking.maskedPhone).toBe("•••• 9999");
    expect(JSON.stringify(shared.body)).not.toMatch(/010-9999|Private note|example\.com/);
    expect((await get(`/shared/${booking.id}`)).status).toBe(404);
  });

  it("sends each reminder once: email to both and SMS to the client", () => {
    const start = Date.parse(booking.startsAt);
    expect(sendDueReminders(server.db, new Date(start - 25 * HOUR))).toBe(0);
    expect(sendDueReminders(server.db, new Date(start - 24 * HOUR))).toBe(3);
    expect(sendDueReminders(server.db, new Date(start - 23 * HOUR))).toBe(0);
    const sms = server.db.select().from(notifications).all().filter((n) => n.channel === "sms");
    expect(sms).toMatchObject([{ recipient: PHONE }]);
  });

  it("sends no reminder for a cancelled booking", async () => {
    await act("cancel");
    expect(sendDueReminders(server.db, new Date(Date.parse(booking.startsAt) - HOUR))).toBe(0);
  });

  it("shows users only their own messages", async () => {
    sendDueReminders(server.db, new Date(Date.parse(booking.startsAt) - HOUR));
    const messages = async (cookie: string) => (await get("/messages", cookie)).body.messages;
    expect((await messages(client.cookie)).map((m: { channel: string }) => m.channel).sort()).toEqual([
      "email",
      "email",
      "sms",
    ]);
    expect(await messages(photographer.cookie)).toHaveLength(2);
    expect(await messages((await signUp("stranger@example.com", "client")).cookie)).toEqual([]);
  });

  it("derives completed from the end time", () => {
    const state = {
      status: "confirmed" as const,
      acceptedAt: null,
      startsAt: "2027-01-01T10:00:00.000Z",
      endsAt: "2027-01-01T11:00:00.000Z",
    };
    expect(displayStatus(state, new Date("2027-01-01T10:59:59.999Z"))).toBe("upcoming");
    expect(displayStatus(state, new Date("2027-01-01T11:00:00.000Z"))).toBe("completed");
    expect(displayStatus({ ...state, status: "declined" }, new Date("2028-01-01"))).toBe("declined");
  });
});
