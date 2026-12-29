import { NextResponse } from "next/server";
import { ApiError, jsonError, requireParent } from "@/lib/api-guard";
import {
  getStudentForSession,
  listStudentCareLogs,
  listStudentScanLogs,
} from "@/lib/server-db";

export async function GET(request: Request) {
  try {
    const session = await requireParent();
    const params = new URL(request.url).searchParams;
    const studentId = params.get("studentId")?.trim();
    const history = params.get("history") === "1";
    if (!studentId) throw new ApiError("A student is required.");
    await getStudentForSession(session, studentId);
    const [scanLogs, careLogs] = await Promise.all([
      listStudentScanLogs(session, studentId, { todayOnly: !history }),
      listStudentCareLogs(session, studentId, { todayOnly: !history }),
    ]);
    return NextResponse.json({ scanLogs, careLogs });
  } catch (error) {
    return jsonError(error, "Could not load today’s timeline.");
  }
}
