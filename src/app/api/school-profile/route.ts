import { NextResponse } from "next/server";
import { jsonError, requireAdmin, requireSession } from "@/lib/api-guard";
import { loadSchoolProfile, saveSchoolProfile } from "@/lib/server-db";
import type { SchoolProfile } from "@/lib/school-profile";

export async function GET() {
  try {
    const session = await requireSession();
    const profile = await loadSchoolProfile(session);
    return NextResponse.json({ profile });
  } catch (error) {
    return jsonError(error, "Could not load the school profile.");
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireAdmin();
    const input = (await request.json()) as Partial<SchoolProfile>;
    const profile = await saveSchoolProfile(session, input);
    return NextResponse.json({ profile });
  } catch (error) {
    return jsonError(error, "Could not save the school profile.");
  }
}
