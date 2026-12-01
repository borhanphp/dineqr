import { NextRequest, NextResponse } from "next/server";
import { cancelOnlineOrderByCustomer, getOnlineOrderForCustomer } from "@/lib/db";
import { HttpError, clientIp, jsonError, parseBody, rateLimit } from "@/lib/http";
import { onlineOrderCancelSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** Customer tracks their order. Needs the secret tracking token from the order link. */
export async function GET(req: NextRequest) {
  try {
    const params = req.nextUrl.searchParams;
    const orderId = params.get("id");
    const token = params.get("t");
    if (!orderId || !token) throw new HttpError(400, "Order id and tracking key are required");
    return NextResponse.json(await getOnlineOrderForCustomer(orderId, token));
  } catch (err) {
    return jsonError(err);
  }
}

/** Customer cancels an order the restaurant has not accepted yet. */
export async function POST(req: NextRequest) {
  try {
    const { orderId, token } = await parseBody(req, onlineOrderCancelSchema);
    await rateLimit(`online-cancel:${clientIp(req)}`, 20, 10 * 60 * 1000);
    const order = await cancelOnlineOrderByCustomer(orderId, token);
    return NextResponse.json({ order });
  } catch (err) {
    return jsonError(err);
  }
}
