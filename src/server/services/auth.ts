import bcrypt from "bcrypt";
import { and, eq, gt, lte } from "drizzle-orm";
import type { LoginInput, PublicUser, SignupInput } from "../../shared/auth";
import type { Db } from "../db/client";
import { sessions, users } from "../db/schema";
import { createSessionToken, hashToken } from "../domain/tokens";
import { HttpError } from "../http/errors";

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const hashPassword = (password: string) => bcrypt.hash(password, 10);

// Compared against when the email is unknown, so both failures take the same time.
const DUMMY_HASH = bcrypt.hashSync("no-such-user", 10);

const publicColumns = { id: users.id, name: users.name, email: users.email, role: users.role };

export async function signup(db: Db, { password, ...input }: SignupInput): Promise<PublicUser> {
  const passwordHash = await hashPassword(password);
  // The unique constraint decides, so two simultaneous signups cannot both succeed.
  const user = db
    .insert(users)
    .values({ ...input, passwordHash })
    .onConflictDoNothing({ target: users.email })
    .returning(publicColumns)
    .get();
  if (!user) throw new HttpError(409, "An account with this email already exists");
  return user;
}

export async function login(db: Db, { email, password }: LoginInput): Promise<PublicUser> {
  const user = db.select().from(users).where(eq(users.email, email)).get();
  const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !matches) throw new HttpError(401, "Wrong email or password");
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

/** Returns the raw token for the cookie. Only its hash is stored. */
export function createSession(db: Db, userId: number, now = new Date()) {
  db.delete(sessions).where(lte(sessions.expiresAt, now)).run();
  const token = createSessionToken();
  db.insert(sessions)
    .values({ tokenHash: hashToken(token), userId, expiresAt: new Date(now.getTime() + SESSION_TTL_MS) })
    .run();
  return token;
}

export function findSessionUser(db: Db, token: string, now = new Date()): PublicUser | undefined {
  return db
    .select(publicColumns)
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, now)))
    .get();
}

export function destroySession(db: Db, token: string) {
  db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token))).run();
}
