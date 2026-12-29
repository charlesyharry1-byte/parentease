import { NextResponse } from "next/server";
import { jsonError, requireSession } from "@/lib/api-guard";
import { loadDesk } from "@/lib/server-db";

export async function GET() {
  try {
    const session = await requireSession();
    const desk = await loadDesk(session);
    return NextResponse.json(desk);
  } catch (error) {
    return jsonError(error, "Could not load the school desk.");
  }
}
