import "server-only";

import { NextResponse } from "next/server";
import { friendlyError } from "./errors";
import {
  readSessionFromCookies,
  toAppRole,
  type SessionPayload,
} from "./auth";
import type { AppRole } from "./types";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function jsonError(error: unknown, fallback = "Request failed.") {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error("[ParentEase API]", error);
  return NextResponse.json(
    { error: friendlyError(error) || fallback },
    { status: 500 },
  );
}

export async function requireSession(roles?: AppRole[]): Promise<SessionPayload> {
  const session = await readSessionFromCookies();
  if (!session) {
    throw new ApiError("Please sign in again to continue.", 401);
  }
  if (roles && !roles.includes(toAppRole(session.role))) {
    throw new ApiError("You do not have access to this school desk.", 403);
  }
  if (!session.schoolId) {
    throw new ApiError("This session is missing a school.", 401);
  }
  return session;
}

export async function requireStaff(): Promise<SessionPayload> {
  return requireSession(["admin", "gate", "driver", "teacher"]);
}

export async function requireParent(): Promise<SessionPayload> {
  const session = await requireSession(["parent"]);
  if (!session.parentWhatsapp) {
    throw new ApiError("This parent session is incomplete.", 401);
  }
  return session;
}

export async function requireAdmin(): Promise<SessionPayload> {
  return requireSession(["admin"]);
}
