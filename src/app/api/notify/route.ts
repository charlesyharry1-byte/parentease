import { NextResponse } from "next/server";
import { ApiError, jsonError, requireStaff } from "@/lib/api-guard";
import { dispatchParentAlert } from "@/lib/parent-notify";
import { getStudentForSession } from "@/lib/server-db";

export async function POST(request: Request) {
  try {
    const session = await requireStaff();
    const body = (await request.json()) as {
      student_id?: string;
      message?: string;
      scan_log_id?: string;
    };
    const studentId = String(body.student_id ?? "").trim();
    if (!studentId) throw new ApiError("A student is required.");
    const student = await getStudentForSession(session, studentId);
    const result = await dispatchParentAlert({
      schoolId: String(session.schoolId),
      student,
      message:
        String(body.message ?? "").trim() ||
        `${student.full_name} has a new ParentEase update.`,
      scanLogId: body.scan_log_id?.trim() || undefined,
    });
    return NextResponse.json(result);
  } catch (error) {
    return jsonError(error, "Could not send the parent alert.");
  }
}
