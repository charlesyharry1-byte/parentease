import { NextResponse } from "next/server";
import { jsonError, requireSession } from "@/lib/api-guard";
import { payFeeBalance } from "@/lib/server-db";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession(["parent", "admin"]);
    const { id } = await context.params;
    const student = await payFeeBalance(session, id);
    return NextResponse.json({ student });
  } catch (error) {
    return jsonError(error, "Could not record the fee payment.");
  }
}
