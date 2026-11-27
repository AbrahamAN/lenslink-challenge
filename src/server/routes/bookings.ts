import { Router } from "express";
import { z } from "zod";
import { bookingSchema } from "../../shared/booking";
import { BOOKING_ACTIONS } from "../../shared/lifecycle";
import { reviewSchema } from "../../shared/review";
import type { Db } from "../db/client";
import { requireUser } from "../http/session";
import type { PaymentGateway } from "../payments/gateway";
import { changeBooking, createBooking, getBooking, getSharedBooking, listBookings } from "../services/bookings";
import { listMessages } from "../services/notifications";
import { createReview } from "../services/reviews";

const params = z.object({ id: z.coerce.number().int().positive() });
const actionParams = params.extend({ action: z.enum(BOOKING_ACTIONS) });

export function bookingRoutes(db: Db, gateway: PaymentGateway) {
  const router = Router();

  router.get("/", (_req, res) => {
    res.json({ bookings: listBookings(db, requireUser(res)) });
  });

  router.post("/", async (req, res) => {
    const client = requireUser(res, "client");
    const booking = await createBooking(db, gateway, client, bookingSchema.parse(req.body));
    res.status(201).json({ booking });
  });

  router.get("/:id", (req, res) => {
    const user = requireUser(res);
    res.json({ booking: getBooking(db, params.parse(req.params).id, user.id) });
  });

  // Must come before "/:id/:action", which would otherwise claim this path.
  router.post("/:id/review", (req, res) => {
    const client = requireUser(res, "client");
    const { id } = params.parse(req.params);
    res.status(201).json({ booking: createReview(db, client, id, reviewSchema.parse(req.body)) });
  });

  router.post("/:id/:action", async (req, res) => {
    const user = requireUser(res);
    const { id, action } = actionParams.parse(req.params);
    res.json({ booking: await changeBooking(db, gateway, user, id, action) });
  });

  return router;
}

/** The only booking route that needs no login: knowing the random token is the permission. */
export function sharedRoutes(db: Db) {
  const router = Router();

  router.get("/:token", (req, res) => {
    res.set({ "X-Robots-Tag": "noindex", "Cache-Control": "no-store" });
    res.json({ booking: getSharedBooking(db, req.params.token) });
  });

  return router;
}

export function messageRoutes(db: Db) {
  const router = Router();

  router.get("/", (_req, res) => {
    res.json({ messages: listMessages(db, requireUser(res)) });
  });

  return router;
}
