import { NextResponse } from "next/server";
import { jsonError, requireSession } from "@/lib/api-guard";
import { listStudentCareLogs, listStudentScanLogs } from "@/lib/server-db";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const [scanLogs, careLogs] = await Promise.all([
      listStudentScanLogs(session, id),
      listStudentCareLogs(session, id),
    ]);
    return NextResponse.json({ scanLogs, careLogs });
  } catch (error) {
    return jsonError(error, "Could not load student logs.");
  }
}
