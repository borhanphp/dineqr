import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { addCategory, addMenuItem, deleteMenuItem, updateMenuItem } from "@/lib/db";
import { requireRestaurantId } from "@/lib/auth";
import { HttpError, jsonError, parseBody } from "@/lib/http";
import {
  categoryCreateSchema,
  menuItemCreateSchema,
  menuItemUpdateSchema,
} from "@/lib/validation";

const createSchema = z.union([categoryCreateSchema, menuItemCreateSchema]);

export async function POST(req: NextRequest) {
  try {
    const restaurantId = await requireRestaurantId();
    const body = await parseBody(req, createSchema);
    if (body.entity === "category") {
      const category = await addCategory(restaurantId, body);
      return NextResponse.json({ category }, { status: 201 });
    }
    const menuItem = await addMenuItem(restaurantId, body);
    return NextResponse.json({ menuItem }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const restaurantId = await requireRestaurantId();
    const { id, updates } = await parseBody(req, menuItemUpdateSchema);
    const menuItem = await updateMenuItem(restaurantId, id, updates);
    return NextResponse.json({ menuItem });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const restaurantId = await requireRestaurantId();
    const id = req.nextUrl.searchParams.get("id");
    if (!id) throw new HttpError(400, "Menu item id required");
    await deleteMenuItem(restaurantId, id);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return jsonError(err);
  }
}
