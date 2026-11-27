import cookieParser from "cookie-parser";
import { sql } from "drizzle-orm";
import express from "express";
import type { Db } from "./db/client";
import { errorHandler, HttpError } from "./http/errors";
import { authenticate } from "./http/session";
import { mockGateway, type PaymentGateway } from "./payments/gateway";
import { authRoutes } from "./routes/auth";
import { bookingRoutes, messageRoutes, sharedRoutes } from "./routes/bookings";
import { browseRoutes, calendarFeedRoutes, ownProfileRoutes } from "./routes/photographers";

/** Dependencies are injected so tests can use an in-memory database and a fake gateway. */
export function createApp(db: Db, gateway: PaymentGateway = mockGateway) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "10kb" }));
  app.use(cookieParser());
  app.use(authenticate(db));

  app.get("/api/health", (_req, res) => {
    db.run(sql`select 1`);
    res.json({ status: "ok" });
  });

  app.use("/api/auth", authRoutes(db));
  app.use("/api/photographer", ownProfileRoutes(db));
  app.use("/api/photographers", browseRoutes(db));
  app.use("/api/bookings", bookingRoutes(db, gateway));
  app.use("/api/shared", sharedRoutes(db));
  app.use("/api/messages", messageRoutes(db));
  app.use("/api/calendar", calendarFeedRoutes(db));

  app.use("/api", () => {
    throw new HttpError(404, "Not found");
  });
  app.use(errorHandler);

  return app;
}
