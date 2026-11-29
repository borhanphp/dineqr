import { NextResponse } from "next/server";
import { getDashboardData } from "@/lib/db";
import { AuthError, requireRestaurantId } from "@/lib/auth";
import { jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const restaurantId = await requireRestaurantId();
    const data = await getDashboardData(restaurantId);
    // The account was deleted after the cookie was issued.
    if (!data) throw new AuthError();
    return NextResponse.json(data);
  } catch (err) {
    return jsonError(err);
  }
}
