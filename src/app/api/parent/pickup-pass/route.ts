import { NextResponse } from "next/server";
import { ApiError, jsonError, requireParent } from "@/lib/api-guard";
import { createPickupPass } from "@/lib/server-db";

export async function POST(request: Request) {
  try {
    const session = await requireParent();
    const body = (await request.json()) as {
      student_id?: string;
      name?: string;
      phone?: string;
      relationship?: string;
    };
    const studentId = String(body.student_id ?? "").trim();
    if (!studentId) throw new ApiError("A student is required.");
    const pass = await createPickupPass(session, studentId, {
      name: String(body.name ?? ""),
      phone: String(body.phone ?? ""),
      relationship: String(body.relationship ?? "Pickup assistant"),
    });
    return NextResponse.json({ pass });
  } catch (error) {
    return jsonError(error, "Could not create the pickup pass.");
  }
}
