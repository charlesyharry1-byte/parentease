import { NextResponse } from "next/server";
import { jsonError, requireSession } from "@/lib/api-guard";
import { setSelfDismiss } from "@/lib/server-db";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession(["parent", "admin"]);
    const { id } = await context.params;
    const body = (await request.json()) as { can_self_dismiss?: boolean };
    const student = await setSelfDismiss(
      session,
      id,
      Boolean(body.can_self_dismiss),
    );
    return NextResponse.json({ student });
  } catch (error) {
    return jsonError(error, "Could not update self-dismiss.");
  }
}
