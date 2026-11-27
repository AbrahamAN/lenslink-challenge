import type { AddressInfo } from "node:net";
import { createApp } from "../src/server/app";
import { createDb } from "../src/server/db/client";
import type { PaymentGateway } from "../src/server/payments/gateway";

/** A real HTTP server on a free port, backed by a fresh in-memory database. */
export async function startTestServer(gateway?: PaymentGateway) {
  const db = createDb(":memory:");
  const server = createApp(db, gateway).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const baseUrl = `http://localhost:${(server.address() as AddressInfo).port}`;

  const request = async (method: string, path: string, options: { body?: unknown; cookie?: string } = {}) => {
    const response = await fetch(baseUrl + path, {
      method,
      headers: {
        ...(options.body === undefined ? {} : { "content-type": "application/json" }),
        ...(options.cookie ? { cookie: options.cookie } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const text = await response.text();
    const setCookie = response.headers.get("set-cookie") ?? "";
    return {
      status: response.status,
      body: text ? JSON.parse(text) : undefined,
      setCookie,
      /** The "name=value" pair to send back on later requests. */
      cookie: setCookie.split(";")[0] ?? "",
    };
  };

  return { db, baseUrl, request, close: () => server.close() };
}
