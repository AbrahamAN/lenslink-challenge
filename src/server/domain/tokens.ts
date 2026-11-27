import { createHash, randomBytes } from "node:crypto";

/** 128 random bits: share links cannot be guessed or enumerated (ASSUMPTIONS C2). */
export const createShareToken = () => randomBytes(16).toString("base64url");

export const createSessionToken = () => randomBytes(32).toString("base64url");

/** A fast hash is enough here: the input is random, so it cannot be brute-forced like a password. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
