import { NextRequest, NextResponse } from "next/server";
import { addDiningTable, deleteDiningTable } from "@/lib/db";
import { requireRestaurantId } from "@/lib/auth";
import { HttpError, jsonError, parseBody } from "@/lib/http";
import { tableCreateSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    const restaurantId = await requireRestaurantId();
    const input = await parseBody(req, tableCreateSchema);
    const table = await addDiningTable(restaurantId, input);
    return NextResponse.json({ table }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const restaurantId = await requireRestaurantId();
    const id = req.nextUrl.searchParams.get("id");
    if (!id) throw new HttpError(400, "Table id required");
    await deleteDiningTable(restaurantId, id);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return jsonError(err);
  }
}
