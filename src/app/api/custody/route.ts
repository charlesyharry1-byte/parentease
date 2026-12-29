import { NextResponse } from "next/server";
import { jsonError, requireStaff } from "@/lib/api-guard";
import { transferCustody } from "@/lib/server-db";
import type { ScanAction } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const session = await requireStaff();
    const input = (await request.json()) as {
      student_id: string;
      action: ScanAction;
      status: string;
      holder: string;
    };
    const result = await transferCustody(session, input);
    return NextResponse.json(result);
  } catch (error) {
    return jsonError(error, "Could not update custody.");
  }
}
