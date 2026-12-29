import { NextResponse } from "next/server";
import { jsonError, requireSession } from "@/lib/api-guard";
import { verifyPickupOtp } from "@/lib/server-db";

export async function POST(request: Request) {
  try {
    const session = await requireSession(["gate", "admin"]);
    const body = (await request.json()) as { student_id?: string; otp?: string };
    const valid = await verifyPickupOtp(
      session,
      String(body.student_id ?? ""),
      String(body.otp ?? ""),
    );
    return NextResponse.json({ valid });
  } catch (error) {
    return jsonError(error, "Could not check the pickup OTP.");
  }
}
