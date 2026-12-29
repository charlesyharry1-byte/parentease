import "server-only";

import { redirect } from "next/navigation";
import {
  homePathForRole,
  readSessionFromCookies,
  toAppRole,
} from "@/lib/auth";
import type { AppRole } from "@/lib/types";

export async function requireModuleRole(role: AppRole) {
  const session = await readSessionFromCookies();
  if (!session) redirect("/");
  if (toAppRole(session.role) !== role) {
    redirect(homePathForRole(session.role));
  }
  return session;
}
