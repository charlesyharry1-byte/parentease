import { NextResponse } from "next/server";
import { jsonError, requireAdmin } from "@/lib/api-guard";
import { deleteStaff } from "@/lib/server-db";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireAdmin();
    const { id } = await context.params;
    await deleteStaff(session, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error, "Could not remove the staff account.");
  }
}
