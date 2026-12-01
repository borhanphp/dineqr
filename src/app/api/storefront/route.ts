import { NextRequest, NextResponse } from "next/server";
import { getStorefront } from "@/lib/db";
import { HttpError, jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Public menu and pickup/delivery rules for a restaurant's online ordering page. */
export async function GET(req: NextRequest) {
  try {
    const slug = req.nextUrl.searchParams.get("slug");
    if (!slug) throw new HttpError(400, "Restaurant slug is required");
    return NextResponse.json(await getStorefront(slug));
  } catch (err) {
    return jsonError(err);
  }
}
