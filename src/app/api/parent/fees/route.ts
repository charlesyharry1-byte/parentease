import { NextResponse } from "next/server";
import { ApiError, jsonError, requireParent } from "@/lib/api-guard";
import { payFeeBalance } from "@/lib/server-db";

export async function POST(request: Request) {
  try {
    const session = await requireParent();
    const body = (await request.json()) as { student_id?: string };
    const studentId = String(body.student_id ?? "").trim();
    if (!studentId) throw new ApiError("A student is required.");
    const student = await payFeeBalance(session, studentId);
    return NextResponse.json({ student });
  } catch (error) {
    return jsonError(error, "Could not record the fee payment.");
  }
}
