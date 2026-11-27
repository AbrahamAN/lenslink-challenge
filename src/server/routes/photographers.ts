import { Router } from "express";
import { z } from "zod";
import { availabilitySchema, profileSchema } from "../../shared/photographer";
import type { Db } from "../db/client";
import { requireUser } from "../http/session";
import { getCalendarFeed, getCalendarFeedPath } from "../services/calendar";
import { listReviews } from "../services/reviews";
import {
  findPhotographer,
  getAvailability,
  getOpenSlots,
  getPhotographer,
  listPhotographers,
  saveAvailability,
  saveProfile,
} from "../services/photographers";

/** A photographer managing their own setup. The ID always comes from the session, never from the request. */
export function ownProfileRoutes(db: Db) {
  const router = Router();

  router.get("/", (_req, res) => {
    const { id } = requireUser(res, "photographer");
    res.json({ profile: findPhotographer(db, id) ?? null, availability: getAvailability(db, id) });
  });

  router.put("/profile", (req, res) => {
    const { id } = requireUser(res, "photographer");
    res.json({ profile: saveProfile(db, id, profileSchema.parse(req.body)) });
  });

  router.put("/availability", (req, res) => {
    const { id } = requireUser(res, "photographer");
    res.json({ availability: saveAvailability(db, id, availabilitySchema.parse(req.body)) });
  });

  router.post("/calendar", (_req, res) => {
    const { id } = requireUser(res, "photographer");
    res.json({ path: getCalendarFeedPath(db, id) });
  });

  return router;
}

/** The feed read by Google and Apple Calendar. No login: the token is the permission. */
export function calendarFeedRoutes(db: Db) {
  const router = Router();

  router.get("/:token.ics", (req, res) => {
    res.set({ "Cache-Control": "no-store", "X-Robots-Tag": "noindex" });
    res.type("text/calendar").send(getCalendarFeed(db, req.params.token));
  });

  return router;
}

const params = z.object({ id: z.coerce.number().int().positive() });
const slotQuery = z.object({ length: z.coerce.number().int().positive() });

/** Clients browsing photographers (ASSUMPTIONS C14). */
export function browseRoutes(db: Db) {
  const router = Router();

  router.get("/", (_req, res) => {
    requireUser(res, "client");
    res.json({ photographers: listPhotographers(db) });
  });

  router.get("/:id", (req, res) => {
    requireUser(res, "client");
    res.json({ photographer: getPhotographer(db, params.parse(req.params).id) });
  });

  router.get("/:id/reviews", (req, res) => {
    requireUser(res, "client");
    res.json({ reviews: listReviews(db, params.parse(req.params).id) });
  });

  router.get("/:id/slots", (req, res) => {
    requireUser(res, "client");
    const { id } = params.parse(req.params);
    res.json({ days: getOpenSlots(db, id, slotQuery.parse(req.query).length) });
  });

  return router;
}
