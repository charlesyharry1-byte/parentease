import "server-only";

import { SESSION_COOKIE, toAppRole, verifySessionToken } from "./auth-token";

export type CronAuth =
  | { ok: true; source: "cron" }
  | { ok: true; source: "admin"; schoolId: string }
  | { ok: false };

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [rawKey, ...rest] = part.trim().split("=");
    if (rawKey === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

export function hasCronSecret(request: Request): boolean {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) return false;
  const header = request.headers.get("authorization") ?? "";
  return header === `Bearer ${cronSecret}`;
}

export async function verifyCron(request: Request): Promise<CronAuth> {
  if (hasCronSecret(request)) {
    return { ok: true, source: "cron" };
  }

  const session = await verifySessionToken(readCookie(request, SESSION_COOKIE));
  if (session && toAppRole(session.role) === "admin" && session.schoolId) {
    return { ok: true, source: "admin", schoolId: session.schoolId };
  }

  return { ok: false };
}
