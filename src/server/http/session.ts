import type { CookieOptions, Request, RequestHandler, Response } from "express";
import type { PublicUser } from "../../shared/auth";
import type { Role } from "../../shared/domain";
import type { Db } from "../db/client";
import { createSession, destroySession, findSessionUser, SESSION_TTL_MS } from "../services/auth";
import { HttpError } from "./errors";

declare global {
  namespace Express {
    interface Locals {
      user?: PublicUser;
    }
  }
}

const COOKIE = "session";

// httpOnly keeps the token away from scripts; SameSite=Lax stops cross-site POSTs from carrying it (CSRF).
const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

const readToken = (req: Request) => {
  const token: unknown = req.cookies[COOKIE];
  return typeof token === "string" ? token : undefined;
};

export function authenticate(db: Db): RequestHandler {
  return (req, res, next) => {
    const token = readToken(req);
    res.locals.user = token ? findSessionUser(db, token) : undefined;
    next();
  };
}

/** The single place where routes enforce "logged in" and "has this role". */
export function requireUser(res: Response, role?: Role): PublicUser {
  const { user } = res.locals;
  if (!user) throw new HttpError(401, "Please log in");
  if (role && user.role !== role) throw new HttpError(403, "Your account cannot do this");
  return user;
}

export function startSession(db: Db, req: Request, res: Response, userId: number) {
  // Replace any session this browser already had.
  const previous = readToken(req);
  if (previous) destroySession(db, previous);
  res.cookie(COOKIE, createSession(db, userId), { ...cookieOptions, maxAge: SESSION_TTL_MS });
}

export function endSession(db: Db, req: Request, res: Response) {
  const token = readToken(req);
  if (token) destroySession(db, token);
  res.clearCookie(COOKIE, cookieOptions);
}
