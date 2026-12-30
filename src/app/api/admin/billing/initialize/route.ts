import { NextResponse } from "next/server";
import { ApiError, jsonError, requireAdmin } from "@/lib/api-guard";
import {
  initializePaystackPayment,
  requestOrigin,
  resolveAdminBillingEmail,
  unpaidAmountNaira,
  unpaidStudents,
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

    const students = await listStudentsForSession(session);
    const unpaid = unpaidStudents(students);
    if (unpaid.length === 0) {
      throw new ApiError("This term’s ParentEase subscription is already settled.");
    }

    const totalDue = unpaidAmountNaira(students);
    const amountInKobo = totalDue * 100;
    if (amountInKobo <= 0) {
      throw new ApiError("There is no unpaid ParentEase subscription amount to collect.");
    }

    const email = await resolveAdminBillingEmail(session);
    const origin = requestOrigin(request);
    const payment = await initializePaystackPayment({
      email: email || "billing@fortlandacademy.ng",
      amountInKobo,
      callbackUrl: `${origin}/admin/billing`,
      schoolId: session.schoolId,
      studentIds: unpaid.map((student) => student.id),
    });

    return NextResponse.json({
      authorization_url: payment.authorizationUrl,
      reference: payment.reference,
      amount: totalDue,
      amountInKobo,
    });
  } catch (error) {
    return jsonError(error, "Could not start the ParentEase subscription payment.");
  }
}
