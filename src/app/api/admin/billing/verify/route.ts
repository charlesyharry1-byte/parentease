import { NextResponse } from "next/server";
import { ApiError, jsonError, requireAdmin } from "@/lib/api-guard";
import {
  loadBillingSummary,
  settleSchoolSubscription,
  unpaidAmountNaira,
  verifyPaystackPayment,
} from "@/lib/billing";
import { listStudentsForSession } from "@/lib/server-db";
import {
  PAYSTACK_MISSING_SECRET_MESSAGE,
  paystackConfigured,
} from "@/lib/subscription";

export async function POST(request: Request) {
  try {
    const session = await requireAdmin();
    if (!paystackConfigured()) {
      throw new ApiError(PAYSTACK_MISSING_SECRET_MESSAGE, 503);
    }

    const body = (await request.json()) as { reference?: string };
    const reference = String(body.reference ?? "").trim();
    if (!reference) throw new ApiError("A Paystack payment reference is required.");

    const summary = await loadBillingSummary(session);
    const existing = summary.invoices.find((item) => item.reference === reference);
    if (existing && summary.balanceDue <= 0) {
      return NextResponse.json({ summary, invoice: existing });
    }

    const verified = await verifyPaystackPayment(reference);
    if (!verified.ok || verified.status !== "success") {
      throw new ApiError("Paystack has not confirmed this subscription payment.", 402);
    }
    if (verified.schoolId && verified.schoolId !== session.schoolId) {
      throw new ApiError("This Paystack payment belongs to a different school.", 403);
    }
    if (verified.currency && verified.currency !== "NGN") {
      throw new ApiError("Paystack returned a payment in an unexpected currency.");
    }

    const students = await listStudentsForSession(session);
    const expectedKobo = unpaidAmountNaira(students) * 100;
    if (expectedKobo > 0 && verified.amountKobo !== expectedKobo) {
      throw new ApiError(
        "The Paystack amount does not match this school’s unpaid ParentEase bill.",
        409,
      );
    }

    const settled = await settleSchoolSubscription(session, {
      reference: verified.reference || reference,
      paymentMode: "paystack",
    });
    return NextResponse.json(settled);
  } catch (error) {
    return jsonError(error, "Could not verify the ParentEase subscription payment.");
  }
}
