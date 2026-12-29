import { NextResponse } from "next/server";
import { jsonError, requireParent } from "@/lib/api-guard";
import { applyDerivedCustody, listStudentsForSession, listTodayScanLogs } from "@/lib/server-db";

export async function GET() {
  try {
    const session = await requireParent();
    const [students, scans] = await Promise.all([
      listStudentsForSession(session),
      listTodayScanLogs(session),
    ]);
    return NextResponse.json({
      students: applyDerivedCustody(students, scans),
    });
  } catch (error) {
    return jsonError(error, "Could not load your children.");
  }
}
