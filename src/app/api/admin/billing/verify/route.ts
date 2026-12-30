import { NextResponse } from "next/server";
import { ApiError, jsonError, requireAdmin } from "@/lib/api-guard";
import { settleSchoolSubscription, verifyPaystackPayment } from "@/lib/billing";
import { paystackConfigured } from "@/lib/subscription";

export async function POST(request: Request) {
  try {
    const session = await requireAdmin();
    if (!paystackConfigured()) {
      throw new ApiError("Paystack is not configured for this school.");
    }
    const body = (await request.json()) as { reference?: string };
    const reference = String(body.reference ?? "").trim();
    if (!reference) throw new ApiError("A Paystack payment reference is required.");
    const paid = await verifyPaystackPayment(reference);
    if (!paid) {
      throw new ApiError("Paystack has not confirmed this subscription payment.", 402);
    }
    const settled = await settleSchoolSubscription(session, {
      reference,
      paymentMode: "paystack",
    });
    return NextResponse.json(settled);
  } catch (error) {
    return jsonError(error, "Could not verify the ParentEase subscription payment.");
  }
}
