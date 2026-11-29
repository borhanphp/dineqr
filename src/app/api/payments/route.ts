import { NextRequest, NextResponse } from "next/server";
import { processGuestPayment, processStaffPayment } from "@/lib/db";
import { requireRestaurantId } from "@/lib/auth";
import { jsonError, parseBody, rateLimit } from "@/lib/http";
import { paymentSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    const input = await parseBody(req, paymentSchema);

    // Staff settling a tab from the dashboard.
    if (input.sessionId) {
      const restaurantId = await requireRestaurantId();
      const result = await processStaffPayment(restaurantId, {
        ...input,
        sessionId: input.sessionId,
      });
      return NextResponse.json(result);
    }

    // Guest paying from the table page.
    const tableToken = input.tableToken!;
    await rateLimit(`pay:${tableToken}`, 20, 10 * 60 * 1000);
    const result = await processGuestPayment({ ...input, tableToken });
    return NextResponse.json(result);
  } catch (err) {
    return jsonError(err);
  }
}
