import { Router } from "express";
import { loginSchema, signupSchema } from "../../shared/auth";
import type { Db } from "../db/client";
import { endSession, startSession } from "../http/session";
import { login, signup } from "../services/auth";

// Express 5 forwards rejected promises to the error handler, so no try/catch wrappers are needed.
export function authRoutes(db: Db) {
  const router = Router();

  router.post("/signup", async (req, res) => {
    const user = await signup(db, signupSchema.parse(req.body));
    startSession(db, req, res, user.id);
    res.status(201).json({ user });
  });

  router.post("/login", async (req, res) => {
    const user = await login(db, loginSchema.parse(req.body));
    startSession(db, req, res, user.id);
    res.json({ user });
  });

  router.post("/logout", (req, res) => {
    endSession(db, req, res);
    res.status(204).end();
  });

  router.get("/me", (_req, res) => {
    res.json({ user: res.locals.user ?? null });
  });

  return router;
}
