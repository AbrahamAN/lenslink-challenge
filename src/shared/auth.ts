import { z } from "zod";
import { ROLES, type Role } from "./domain";

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email").max(254));

// bcrypt silently ignores everything after 72 bytes, so longer passwords are rejected.
const fitsBcrypt = (value: string) => new TextEncoder().encode(value).length <= 72;

export const signupSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(80),
  email,
  password: z.string().min(8, "Use at least 8 characters").refine(fitsBcrypt, "Password is too long"),
  role: z.enum(ROLES, "Choose a role"),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password").refine(fitsBcrypt, "Password is too long"),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

/** The only user fields that ever leave the server. */
export type PublicUser = { id: number; name: string; email: string; role: Role };
