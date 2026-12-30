import { NextResponse } from "next/server";
import { jsonError, requireAdmin } from "@/lib/api-guard";
import { listStudentCareLogs, listStudentScanLogs } from "@/lib/server-db";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireAdmin();
    const { id } = await context.params;
    const [scanLogs, careLogs] = await Promise.all([
      listStudentScanLogs(session, id, { todayOnly: false }),
      listStudentCareLogs(session, id, { todayOnly: false }),
    ]);
    return NextResponse.json({
      scanLogs: scanLogs.slice(-12).reverse(),
      careLogs: careLogs.slice(-8).reverse(),
    });
  } catch (error) {
    return jsonError(error, "Could not load student custody logs.");
  }
}
