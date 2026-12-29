import { NextResponse } from "next/server";
import { ApiError, jsonError, requireParent } from "@/lib/api-guard";
import { setSelfDismiss } from "@/lib/server-db";

export async function POST(request: Request) {
  try {
    const session = await requireParent();
    const body = (await request.json()) as {
      student_id?: string;
      can_self_dismiss?: boolean;
    };
    const studentId = String(body.student_id ?? "").trim();
    if (!studentId) throw new ApiError("A student is required.");
    const student = await setSelfDismiss(
      session,
      studentId,
      Boolean(body.can_self_dismiss),
    );
    return NextResponse.json({ student });
  } catch (error) {
    return jsonError(error, "Could not update self-dismiss.");
  }
}
