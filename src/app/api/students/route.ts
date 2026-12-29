import { NextResponse } from "next/server";
import { jsonError, requireAdmin } from "@/lib/api-guard";
import { addStudent } from "@/lib/server-db";
import type { NewStudentInput } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const session = await requireAdmin();
    const input = (await request.json()) as NewStudentInput;
    const student = await addStudent(session, input);
    return NextResponse.json({ student });
  } catch (error) {
    return jsonError(error, "Could not save the student.");
  }
}
