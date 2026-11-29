import { NextRequest, NextResponse } from "next/server";
import { placeTableOrder, updateOrderStatus } from "@/lib/db";
import { requireRestaurantId } from "@/lib/auth";
import { jsonError, parseBody, rateLimit } from "@/lib/http";
import { orderStatusSchema, placeOrderSchema } from "@/lib/validation";

/** Guest places an order round. Authorised by the table's QR token. */
export async function POST(req: NextRequest) {
  try {
    const input = await parseBody(req, placeOrderSchema);
    await rateLimit(`order:${input.tableToken}`, 30, 10 * 60 * 1000);
    const result = await placeTableOrder(input);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}

/** Kitchen / waiter updates an order's status. */
export async function PATCH(req: NextRequest) {
  try {
    const restaurantId = await requireRestaurantId();
    const { orderId, status } = await parseBody(req, orderStatusSchema);
    const order = await updateOrderStatus(restaurantId, orderId, status);
    return NextResponse.json({ order });
  } catch (err) {
    return jsonError(err);
  }
}
