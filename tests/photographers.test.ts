import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startTestServer } from "./helpers";

const profile = {
  bio: "Portraits on location",
  city: "Austin",
  hourlyRate: "19.99",
  timezone: "America/Chicago",
  sessionLengths: ["120", "60", "60"],
};
const everyDay = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, startMinute: 540, endMinute: 1020 }));

describe("photographer setup and browsing", () => {
  let server: Awaited<ReturnType<typeof startTestServer>>;
  let photographer: string;
  let client: string;

  const signUp = async (role: string) => {
    const response = await server.request("POST", "/api/auth/signup", {
      body: { name: `Test ${role}`, email: `${role}@example.com`, password: "test-password", role },
    });
    return response.cookie;
  };
  const save = (path: string, body: unknown, cookie = photographer) =>
    server.request("PUT", `/api/photographer/${path}`, { body, cookie });
  const browse = (path: string, cookie = client) => server.request("GET", `/api/photographers${path}`, { cookie });

  beforeEach(async () => {
    server = await startTestServer();
    photographer = await signUp("photographer");
    client = await signUp("client");
  });
  afterEach(() => server.close());

  it("enforces login and roles", async () => {
    expect((await server.request("GET", "/api/photographers")).status).toBe(401);
    expect((await browse("", photographer)).status).toBe(403);
    expect((await save("profile", profile, client)).status).toBe(403);
  });

  it("lists a photographer only once they have a profile", async () => {
    expect((await browse("")).body.photographers).toEqual([]);

    const saved = await save("profile", profile);
    expect(saved.body.profile).toMatchObject({ hourlyRateCents: 1999, sessionLengths: [60, 120] });
    expect((await browse("")).body.photographers).toHaveLength(1);
  });

  it("updates an existing profile", async () => {
    await save("profile", profile);
    const updated = await save("profile", { ...profile, hourlyRate: 200, sessionLengths: [30] });
    expect(updated.body.profile).toMatchObject({ hourlyRateCents: 20_000, sessionLengths: [30] });
  });

  it.each([
    ["a zero rate", { hourlyRate: "0" }, "hourlyRate"],
    ["an empty rate", { hourlyRate: "" }, "hourlyRate"],
    ["a fraction of a cent", { hourlyRate: "10.001" }, "hourlyRate"],
    ["an unknown time zone", { timezone: "Mars/Olympus" }, "timezone"],
    ["no session lengths", { sessionLengths: [] }, "sessionLengths"],
    ["an unsupported length", { sessionLengths: [45] }, "sessionLengths"],
  ])("rejects %s", async (_label, overrides, field) => {
    const response = await save("profile", { ...profile, ...overrides });
    expect(response.status).toBe(400);
    expect(response.body.fields).toHaveProperty(field);
  });

  it("requires a profile before availability", async () => {
    expect((await save("availability", { windows: everyDay, blockedDates: [] })).status).toBe(409);
  });

  it.each([
    ["a window ending before it starts", { windows: [{ weekday: 1, startMinute: 600, endMinute: 540 }] }],
    ["two windows on one weekday", { windows: [everyDay[0], everyDay[0]] }],
    ["an impossible date", { blockedDates: ["2027-02-30"] }],
    ["a duplicated date", { blockedDates: ["2027-03-01", "2027-03-01"] }],
  ])("rejects %s", async (_label, overrides) => {
    await save("profile", profile);
    const response = await save("availability", { windows: everyDay, blockedDates: [], ...overrides });
    expect(response.status).toBe(400);
  });

  it("turns saved availability into open slots", async () => {
    const { body } = await save("profile", profile);
    const id = body.profile.id;
    expect((await browse(`/${id}/slots?length=60`)).body.days).toEqual([]);

    await save("availability", { windows: everyDay, blockedDates: [] });
    const open = (await browse(`/${id}/slots?length=60`)).body.days;
    expect(open.length).toBeGreaterThan(50);

    await save("availability", { windows: everyDay, blockedDates: [open[0].date] });
    const afterBlocking = (await browse(`/${id}/slots?length=60`)).body.days;
    expect(afterBlocking[0].date).toBe(open[1].date);
  });

  it("rejects unknown photographers and lengths", async () => {
    const { body } = await save("profile", profile);
    expect((await browse(`/${body.profile.id}/slots?length=30`)).status).toBe(400);
    expect((await browse(`/${body.profile.id}/slots`)).status).toBe(400);
    expect((await browse("/999")).status).toBe(404);
    expect((await browse("/abc")).status).toBe(400);
  });
});
