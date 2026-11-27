import { Router } from "express";
import { z } from "zod";
import { bookingSchema } from "../../shared/booking";
import type { Db } from "../db/client";
import { requireUser } from "../http/session";
import type { PaymentGateway } from "../payments/gateway";
import { createBooking, getBooking } from "../services/bookings";

const params = z.object({ id: z.coerce.number().int().positive() });

export function bookingRoutes(db: Db, gateway: PaymentGateway) {
  const router = Router();

  router.post("/", async (req, res) => {
    const client = requireUser(res, "client");
    const booking = await createBooking(db, gateway, client, bookingSchema.parse(req.body));
    res.status(201).json({ booking });
  });

  router.get("/:id", (req, res) => {
    const user = requireUser(res);
    res.json({ booking: getBooking(db, params.parse(req.params).id, user.id) });
  });

  return router;
}
