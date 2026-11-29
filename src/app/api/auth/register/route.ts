import { NextRequest, NextResponse } from "next/server";
import { registerRestaurant } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth";
import { clientIp, jsonError, parseBody, rateLimit } from "@/lib/http";
import { registerSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    await rateLimit(`register:${clientIp(req)}`, 5, 60 * 60 * 1000);
    const input = await parseBody(req, registerSchema);
    const restaurant = await registerRestaurant(input);
    const res = NextResponse.json({ restaurant }, { status: 201 });
    await setSessionCookie(res, restaurant.id);
    return res;
  } catch (err) {
    return jsonError(err);
  }
}
