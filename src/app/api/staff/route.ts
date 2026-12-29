import { NextResponse } from "next/server";
import { jsonError, requireAdmin } from "@/lib/api-guard";
import { addStaff } from "@/lib/server-db";
import type { NewStaffInput } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const session = await requireAdmin();
    const input = (await request.json()) as NewStaffInput;
    const staff = await addStaff(session, input);
    return NextResponse.json({ staff });
  } catch (error) {
    return jsonError(error, "Could not create the staff account.");
  }
}
