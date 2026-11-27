import { randomBytes } from "node:crypto";

/** 128 random bits: share links cannot be guessed or enumerated (ASSUMPTIONS C2). */
export const createShareToken = () => randomBytes(16).toString("base64url");
