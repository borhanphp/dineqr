import { NextRequest, NextResponse } from "next/server";
import { createServiceRequest, updateServiceRequestStatus } from "@/lib/db";
import { requireRestaurantId } from "@/lib/auth";
import { jsonError, parseBody, rateLimit } from "@/lib/http";
import { serviceRequestCreateSchema, serviceRequestStatusSchema } from "@/lib/validation";

/** Guest rings the service bell. Authorised by the table's QR token. */
export async function POST(req: NextRequest) {
  try {
    const input = await parseBody(req, serviceRequestCreateSchema);
    await rateLimit(`bell:${input.tableToken}`, 20, 10 * 60 * 1000);
    const serviceRequest = await createServiceRequest(input);
    return NextResponse.json({ serviceRequest }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}

/** Staff acknowledge / resolve a request. */
export async function PATCH(req: NextRequest) {
  try {
    const restaurantId = await requireRestaurantId();
    const { requestId, status } = await parseBody(req, serviceRequestStatusSchema);
    const serviceRequest = await updateServiceRequestStatus(restaurantId, requestId, status);
    return NextResponse.json({ serviceRequest });
  } catch (err) {
    return jsonError(err);
  }
}
