import type { Response } from "express";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sessions, users } from "../src/server/db/schema";
import { requireUser } from "../src/server/http/session";
import { findSessionUser, SESSION_TTL_MS } from "../src/server/services/auth";
import { startTestServer } from "./helpers";

const account = { name: "Test Client", email: "Test@Example.com", password: "test-password", role: "client" };
const credentials = { email: "test@example.com", password: account.password };

describe("auth", () => {
  let server: Awaited<ReturnType<typeof startTestServer>>;

  beforeEach(async () => {
    server = await startTestServer();
  });
  afterEach(() => server.close());

  const signUp = (overrides: object = {}) =>
    server.request("POST", "/api/auth/signup", { body: { ...account, ...overrides } });

  it("signs up, normalises the email and starts a session", async () => {
    const signup = await signUp();
    expect(signup.status).toBe(201);
    expect(signup.body.user).toEqual({ id: 1, name: "Test Client", email: "test@example.com", role: "client" });
    expect(signup.setCookie).toContain("HttpOnly");
    expect(signup.setCookie).toContain("SameSite=Lax");

    const me = await server.request("GET", "/api/auth/me", { cookie: signup.cookie });
    expect(me.body.user.email).toBe("test@example.com");
  });

  it("stores neither the password nor the session token in readable form", async () => {
    const { cookie } = await signUp();
    const token = cookie.split("=")[1] ?? "";
    expect(server.db.select().from(users).get()?.passwordHash).not.toContain(account.password);
    expect(server.db.select().from(sessions).get()?.tokenHash).not.toBe(token);
  });

  it("rejects a duplicate email regardless of case", async () => {
    await signUp();
    const duplicate = await signUp({ email: "TEST@example.com", role: "photographer" });
    expect(duplicate.status).toBe(409);
  });

  it.each([
    ["an unknown role", { role: "admin" }, "role"],
    ["a short password", { password: "short" }, "password"],
    ["a password over 72 bytes", { password: "é".repeat(37) }, "password"],
    ["a malformed email", { email: "nope" }, "email"],
    ["a blank name", { name: "   " }, "name"],
  ])("rejects %s", async (_label, overrides, field) => {
    const response = await signUp(overrides);
    expect(response.status).toBe(400);
    expect(response.body.fields).toHaveProperty(field);
  });

  it("answers wrong passwords and unknown emails identically", async () => {
    await signUp();
    const wrong = await server.request("POST", "/api/auth/login", { body: { ...credentials, password: "wrong-one" } });
    const unknown = await server.request("POST", "/api/auth/login", {
      body: { ...credentials, email: "nobody@example.com" },
    });
    expect(wrong.status).toBe(401);
    expect({ status: unknown.status, body: unknown.body }).toEqual({ status: wrong.status, body: wrong.body });
  });

  it("invalidates the session on the server at logout", async () => {
    await signUp();
    const { cookie } = await server.request("POST", "/api/auth/login", { body: credentials });
    expect((await server.request("POST", "/api/auth/logout", { cookie })).status).toBe(204);

    // Replaying the old cookie must not work.
    const me = await server.request("GET", "/api/auth/me", { cookie });
    expect(me.body.user).toBeNull();
  });

  it("ignores expired sessions", async () => {
    const { cookie } = await signUp();
    const token = cookie.split("=")[1] ?? "";
    expect(findSessionUser(server.db, token)).toBeDefined();
    expect(findSessionUser(server.db, token, new Date(Date.now() + SESSION_TTL_MS + 1000))).toBeUndefined();
  });

  it("rejects malformed JSON with a 400", async () => {
    const response = await server.request("POST", "/api/auth/login", { body: "not an object" });
    expect(response.status).toBe(400);
  });
});

describe("requireUser", () => {
  const client = { id: 1, name: "C", email: "c@example.com", role: "client" as const };
  const response = (user?: typeof client) => ({ locals: { user } }) as unknown as Response;

  it("returns 401 without a user and 403 for the wrong role", () => {
    expect(() => requireUser(response())).toThrow(expect.objectContaining({ status: 401 }));
    expect(() => requireUser(response(client), "photographer")).toThrow(expect.objectContaining({ status: 403 }));
    expect(requireUser(response(client), "client")).toBe(client);
  });
});
