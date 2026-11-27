import cookieParser from "cookie-parser";
import { sql } from "drizzle-orm";
import express from "express";
import type { Db } from "./db/client";
import { errorHandler, HttpError } from "./http/errors";

/** The database is injected so tests can run against an in-memory one. */
export function createApp(db: Db) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "10kb" }));
  app.use(cookieParser());

  app.get("/api/health", (_req, res) => {
    db.run(sql`select 1`);
    res.json({ status: "ok" });
  });

  app.use("/api", () => {
    throw new HttpError(404, "Not found");
  });
  app.use(errorHandler);

  return app;
}
