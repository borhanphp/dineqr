import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { listPublicRestaurants, updateRestaurantSettings } from "@/lib/db";
import { requireRestaurantId } from "@/lib/auth";
import { jsonError, parseBody } from "@/lib/http";
import { settingsSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** Public directory: names and slugs only. */
export async function GET() {
  try {
    return NextResponse.json({ restaurants: await listPublicRestaurants() });
  } catch (err) {
    return jsonError(err);
  }
}

/** Update the signed-in restaurant's own settings. */
export async function PATCH(req: NextRequest) {
  try {
    const restaurantId = await requireRestaurantId();
    const { updates } = await parseBody(req, z.object({ updates: settingsSchema }));
    const restaurant = await updateRestaurantSettings(restaurantId, updates);
    return NextResponse.json({ restaurant });
  } catch (err) {
    return jsonError(err);
  }
}
