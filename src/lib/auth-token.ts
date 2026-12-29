import { SignJWT, jwtVerify } from "jose";
import { ROLE_HOME } from "./constants";
import type { AppRole, SessionUser } from "./types";

export const SESSION_COOKIE = "parentease_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 12;

export type StaffSessionRole = "admin" | "security" | "driver" | "teacher";
export type SessionRole = StaffSessionRole | "parent";

export type SessionPayload = {
  userId?: string;
  role: SessionRole;
  schoolId: string;
  fullName?: string;
  assignedRouteOrClass?: string | null;
  parentWhatsapp?: string;
};

export function sessionSecret(): Uint8Array {
  const explicit =
    process.env.AUTH_SECRET?.trim() || process.env.PARENTEASE_SESSION_SECRET?.trim();
  const fallback = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const secret = explicit || fallback;
  if (!secret) {
    throw new Error("AUTH_SECRET is not configured for ParentEase sessions.");
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(sessionSecret());
}

export async function verifySessionToken(
  token: string | undefined | null,
): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, sessionSecret());
    const role = String(payload.role ?? "");
    const schoolId = String(payload.schoolId ?? "").trim();
    if (!schoolId) return null;
    if (
      role !== "admin" &&
      role !== "security" &&
      role !== "driver" &&
      role !== "teacher" &&
      role !== "parent"
    ) {
      return null;
    }
    return {
      userId: payload.userId ? String(payload.userId) : undefined,
      role,
      schoolId,
      fullName: payload.fullName ? String(payload.fullName) : undefined,
      assignedRouteOrClass:
        payload.assignedRouteOrClass == null
          ? null
          : String(payload.assignedRouteOrClass),
      parentWhatsapp: payload.parentWhatsapp
        ? String(payload.parentWhatsapp)
        : undefined,
    };
  } catch {
    return null;
  }
}

export function toAppRole(role: SessionRole | string): AppRole {
  const value = String(role).toLowerCase();
  if (value === "security" || value === "gate" || value.includes("guard")) {
    return "gate";
  }
  if (value === "driver") return "driver";
  if (value === "teacher") return "teacher";
  if (value === "parent") return "parent";
  return "admin";
}

export function toDbRole(role: string): StaffSessionRole {
  const value = role.toLowerCase();
  if (value === "gate" || value === "security" || value.includes("guard")) {
    return "security";
  }
  if (value === "driver") return "driver";
  if (value === "teacher") return "teacher";
  return "admin";
}

export function homePathForRole(role: SessionRole | string): string {
  return ROLE_HOME[toAppRole(role)];
}

export function toSessionUser(payload: SessionPayload): SessionUser {
  const role = toAppRole(payload.role);
  if (role === "parent") {
    const phone = payload.parentWhatsapp || "";
    return {
      role,
      id: phone,
      name: payload.fullName || "Parent",
      phone,
      schoolId: payload.schoolId,
    };
  }
  return {
    role,
    id: payload.userId || "",
    name: payload.fullName || "Staff",
    bus_route: payload.assignedRouteOrClass ?? null,
    schoolId: payload.schoolId,
  };
}

export function requiredRoleForPath(pathname: string): AppRole | null {
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return "admin";
  if (
    pathname === "/security" ||
    pathname.startsWith("/security/") ||
    pathname === "/scanner"
  ) {
    return "gate";
  }
  if (pathname === "/driver" || pathname.startsWith("/driver/")) return "driver";
  if (pathname === "/teacher" || pathname.startsWith("/teacher/")) return "teacher";
  if (pathname === "/parent" || pathname.startsWith("/parent/")) return "parent";
  return null;
}
