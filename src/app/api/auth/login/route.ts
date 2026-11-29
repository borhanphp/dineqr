import { NextRequest, NextResponse } from "next/server";
import { authenticateRestaurant } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth";
import { clientIp, HttpError, jsonError, parseBody, rateLimit } from "@/lib/http";
import { loginSchema } from "@/lib/validation";

const WINDOW_MS = 15 * 60 * 1000;

export async function POST(req: NextRequest) {
  try {
    const ip = clientIp(req);
    await rateLimit(`login-ip:${ip}`, 50, WINDOW_MS);
    const { email, password } = await parseBody(req, loginSchema);
    await rateLimit(`login:${ip}:${email}`, 10, WINDOW_MS);

    const restaurant = await authenticateRestaurant(email, password);
    if (!restaurant) throw new HttpError(401, "Incorrect email or password.");

    const res = NextResponse.json({ restaurant: { slug: restaurant.slug } });
    await setSessionCookie(res, restaurant.id);
    return res;
  } catch (err) {
    return jsonError(err);
  }
}
