import { NextRequest, NextResponse } from "next/server";
import { placeOnlineOrder, updateOnlineOrderStatus } from "@/lib/db";
import { requireRestaurantId } from "@/lib/auth";
import { clientIp, jsonError, parseBody, rateLimit } from "@/lib/http";
import { onlineOrderSchema, onlineOrderStatusSchema } from "@/lib/validation";

/**
 * A customer outside the restaurant places a pickup or delivery order.
 * There is no table QR token here, so abuse is limited per IP and per phone,
 * and every order waits for the restaurant to accept it before cooking starts.
 */
export async function POST(req: NextRequest) {
  try {
    const input = await parseBody(req, onlineOrderSchema);
    await rateLimit(`online-order:ip:${clientIp(req)}`, 6, 15 * 60 * 1000);
    await rateLimit(`online-order:phone:${input.customerPhone.replace(/[\s-]/g, "")}`, 6, 60 * 60 * 1000);
    const order = await placeOnlineOrder(input);
    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}

/** Restaurant staff accept, reject or advance an online order. */
export async function PATCH(req: NextRequest) {
  try {
    const restaurantId = await requireRestaurantId();
    const input = await parseBody(req, onlineOrderStatusSchema);
    const order = await updateOnlineOrderStatus(restaurantId, input);
    return NextResponse.json({ order });
  } catch (err) {
    return jsonError(err);
  }
}
