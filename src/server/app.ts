import cookieParser from "cookie-parser";
import express from "express";
import { errorHandler, HttpError } from "./http/errors";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "10kb" }));
  app.use(cookieParser());

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api", () => {
    throw new HttpError(404, "Not found");
  });
  app.use(errorHandler);

  return app;
}
