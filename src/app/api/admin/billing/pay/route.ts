import { NextResponse } from "next/server";
import { ApiError, jsonError, requireAdmin } from "@/lib/api-guard";
import {
  initializePaystackPayment,
  loadBillingSummary,
  settleSchoolSubscription,
} from "@/lib/billing";
import { paystackConfigured } from "@/lib/subscription";

export async function POST(request: Request) {
  try {
    const session = await requireAdmin();
    const summary = await loadBillingSummary(session);
    if (summary.balanceDue <= 0) {
      throw new ApiError("This term’s ParentEase subscription is already settled.");
    }

    const origin = new URL(request.url).origin;
    const reference = `PE-${session.schoolId.slice(0, 8)}-${Date.now()}`;

    if (!paystackConfigured()) {
      const settled = await settleSchoolSubscription(session, {
        reference,
        paymentMode: "test",
      });
      return NextResponse.json({
        mode: "test",
        ...settled,
      });
    }

    const email = "billing@parentease.ng";
    const payment = await initializePaystackPayment({
      email,
      amountNaira: summary.balanceDue,
      reference,
      callbackUrl: `${origin}/admin/billing?reference=${encodeURIComponent(reference)}`,
      schoolId: session.schoolId,
    });
    return NextResponse.json({
      mode: "paystack",
      authorizationUrl: payment.authorizationUrl,
      reference: payment.reference,
    });
  } catch (error) {
    return jsonError(error, "Could not start the ParentEase subscription payment.");
  }
}
