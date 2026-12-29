"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { LoadingState } from "./LoadingState";
import { ROLE_HOME } from "@/lib/constants";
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

  useEffect(() => {
    if (!ready) return;
    if (!session) {
      router.replace("/");
      return;
    }
    if (!roles.includes(session.role)) {
      router.replace(ROLE_HOME[session.role]);
    }
  }, [ready, session, roles, router]);

  if (!ready || !session || !roles.includes(session.role)) {
    return <LoadingState label="Checking your ParentEase role…" />;
  }

  return <>{children}</>;
}
