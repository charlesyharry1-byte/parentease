import { NextResponse } from "next/server";
import { jsonError, requireParent } from "@/lib/api-guard";
import { listParentNotifications } from "@/lib/server-db";

export async function GET() {
  try {
    const session = await requireParent();
    const payload = await listParentNotifications(session);
    return NextResponse.json(payload);
  } catch (error) {
    return jsonError(error, "Could not load parent notifications.");
  }
}
