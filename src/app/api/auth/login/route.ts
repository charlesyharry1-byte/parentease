import { NextResponse } from "next/server";
import { jsonError, ApiError } from "@/lib/api-guard";
import {
  sessionCookieOptions,
  SESSION_COOKIE,
  signSession,
  toDbRole,
  toSessionUser,
  type SessionPayload,
} from "@/lib/auth";
import { normalizePhone } from "@/lib/format";
import { findParentLogin, findStaffForLogin } from "@/lib/server-db";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      role?: string;
      phone_or_email?: string;
      access_pin?: string;
      parent_whatsapp?: string;
    };
    const role = String(body.role ?? "").trim().toLowerCase();

    let payload: SessionPayload;
    if (role === "parent") {
      const phone = normalizePhone(String(body.parent_whatsapp ?? "").trim());
      if (!phone) throw new ApiError("Enter the parent WhatsApp number.");
      const parent = await findParentLogin(phone);
      if (!parent) {
        throw new ApiError("No student is linked to that WhatsApp number.", 401);
      }
      payload = {
        role: "parent",
        schoolId: parent.schoolId,
        parentWhatsapp: parent.parentWhatsapp,
        fullName: parent.parentName,
      };
    } else {
      const identifier = String(body.phone_or_email ?? "").trim();
      const pin = String(body.access_pin ?? "").trim();
      if (!identifier || !pin) {
        throw new ApiError("Enter the staff email or phone and 4-digit PIN.");
      }
      const staff = await findStaffForLogin(identifier, pin);
      if (!staff) {
        throw new ApiError(
          "Those staff details do not match a ParentEase account.",
          401,
        );
      }
      const dbRole = toDbRole(staff.role);
      if (role && role !== "staff" && toDbRole(role) !== dbRole) {
        throw new ApiError("That account belongs to a different staff role.", 403);
      }
      payload = {
        userId: staff.id,
        role: dbRole,
        schoolId: staff.schoolId,
        fullName: staff.fullName,
        assignedRouteOrClass: staff.assignedRouteOrClass,
      };
    }

    const token = await signSession(payload);
    const response = NextResponse.json({ session: toSessionUser(payload) });
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return response;
  } catch (error) {
    return jsonError(error, "Could not sign in.");
  }
}
