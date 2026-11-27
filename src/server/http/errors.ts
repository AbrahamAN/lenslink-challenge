import type { ErrorRequestHandler } from "express";
import { z, ZodError } from "zod";

/** A failure whose message is safe to show to the client. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({ error: "Invalid input", fields: z.flattenError(err).fieldErrors });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  // express.json() rejects malformed or oversized bodies with a 4xx status.
  if (err instanceof Error && "status" in err && typeof err.status === "number" && err.status < 500) {
    res.status(err.status).json({ error: "Invalid request body" });
    return;
  }
  console.error(err);
  res.status(500).json({ error: "Something went wrong" });
};
