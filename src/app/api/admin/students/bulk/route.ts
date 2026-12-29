import { NextResponse } from "next/server";
import { ApiError, jsonError, requireAdmin } from "@/lib/api-guard";
import { sanitizeBulkStudents } from "@/lib/bulk-students";
import { addStudentsBulk } from "@/lib/server-db";

export async function POST(request: Request) {
  try {
    const session = await requireAdmin();
    const body = (await request.json()) as { students?: unknown };
    let studentsInput;
    try {
      studentsInput = sanitizeBulkStudents(body.students ?? body);
    } catch (error) {
      throw new ApiError(
        error instanceof Error ? error.message : "Could not read the student list.",
      );
    }
    const students = await addStudentsBulk(session, studentsInput);
    return NextResponse.json({ students, imported: students.length });
  } catch (error) {
    return jsonError(error, "Could not import the students.");
  }
}
