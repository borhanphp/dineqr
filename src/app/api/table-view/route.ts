import { NextRequest, NextResponse } from "next/server";
import { getTableCustomerView } from "@/lib/db";
import { HttpError, jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const params = req.nextUrl.searchParams;
    const slug = params.get("slug");
    const table = params.get("table");
    if (!slug || !table) {
      throw new HttpError(400, "Both restaurant slug and table number are required");
    }
    const data = await getTableCustomerView(slug, table, params.get("k"));
    return NextResponse.json(data);
  } catch (err) {
    return jsonError(err);
  }
}
