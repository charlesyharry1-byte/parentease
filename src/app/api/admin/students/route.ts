import { NextResponse } from "next/server";
import { ApiError, jsonError, requireAdmin } from "@/lib/api-guard";
import {
  addStudent,
  listStudentsForSession,
  setSelfDismiss,
  setStudentBusTier,
  updateStudentForSession,
} from "@/lib/server-db";
import type { NewStudentInput } from "@/lib/types";

export async function GET() {
  try {
    const session = await requireAdmin();
    const students = await listStudentsForSession(session);
    return NextResponse.json({ students });
  } catch (error) {
    return jsonError(error, "Could not load students.");
  }
}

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

export async function PATCH(request: Request) {
  try {
    const session = await requireAdmin();
    const body = (await request.json()) as {
      id?: string;
      can_self_dismiss?: boolean;
      uses_school_bus?: boolean;
      bus_route?: string | null;
      pickup_otp?: string | null;
    };
    const id = String(body.id ?? "").trim();
    if (!id) {
      throw new ApiError("Choose a student to update.");
    }

    if (typeof body.can_self_dismiss === "boolean") {
      const student = await setSelfDismiss(session, id, body.can_self_dismiss);
      return NextResponse.json({ student });
    }

    if (typeof body.uses_school_bus === "boolean") {
      const student = await setStudentBusTier(
        session,
        id,
        body.uses_school_bus,
        body.bus_route,
      );
      return NextResponse.json({ student });
    }

    const patch: Record<string, unknown> = {};
    if ("pickup_otp" in body) patch.pickup_otp = body.pickup_otp ?? null;
    if (Object.keys(patch).length === 0) {
      throw new ApiError("No student changes were provided.");
    }
    const student = await updateStudentForSession(session, id, patch);
    return NextResponse.json({ student });
  } catch (error) {
    return jsonError(error, "Could not update the student.");
  }
}
