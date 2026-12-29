import { NextResponse } from "next/server";
import { jsonError } from "@/lib/api-guard";
import { readSessionFromCookies, toSessionUser } from "@/lib/auth";

export async function GET() {
  try {
    const session = await readSessionFromCookies();
    if (!session) {
      return NextResponse.json({ session: null }, { status: 401 });
    }
    return NextResponse.json({ session: toSessionUser(session) });
  } catch (error) {
    return jsonError(error, "Could not read the current session.");
  }
}
