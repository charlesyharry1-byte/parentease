"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LoadingState } from "./LoadingState";
import { ROLE_HOME } from "@/lib/constants";
import { requiredRoleForPath } from "@/lib/auth-token";
import { useAuth } from "@/lib/auth-context";
import type { AppRole } from "@/lib/types";

export function RequireRole({
  roles,
  children,
}: {
  roles: AppRole[];
  children: React.ReactNode;
}) {
  const { session, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const expectedRole = requiredRoleForPath(pathname);

  useEffect(() => {
    if (!ready) return;
    if (!session) {
      router.replace("/");
      return;
    }
    if (!roles.includes(session.role) || (expectedRole && session.role !== expectedRole)) {
      router.replace(ROLE_HOME[session.role]);
    }
  }, [ready, session, roles, router, expectedRole]);

  if (!ready || !session || !roles.includes(session.role)) {
    return <LoadingState label="Checking your ParentEase role…" />;
  }

  return <>{children}</>;
}
