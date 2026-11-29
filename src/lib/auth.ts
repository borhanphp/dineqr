// Node-only auth helpers for route handlers.
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
  verifySessionToken,
} from "./auth-token";

const BCRYPT_ROUNDS = 12;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/** Thrown by requireRestaurantId(); turned into a 401 by jsonError(). */
export class AuthError extends Error {
  constructor() {
    super("Please sign in to your restaurant dashboard.");
  }
}

/** Returns the logged-in restaurant's id, or null. */
export async function getSessionRestaurantId(): Promise<string | null> {
  const store = await cookies();
  const claims = await verifySessionToken(store.get(SESSION_COOKIE)?.value);
  return claims?.restaurantId ?? null;
}

export async function requireRestaurantId(): Promise<string> {
  const id = await getSessionRestaurantId();
  if (!id) throw new AuthError();
  return id;
}

export async function setSessionCookie(res: NextResponse, restaurantId: string) {
  const token = await signSessionToken({ restaurantId });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    // Lax keeps the cookie off cross-site POSTs, which is our CSRF protection.
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}
