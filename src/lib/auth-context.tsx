"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { ROLE_HOME } from "./constants";
import { logoutWithApi, readServerSession } from "./store";
import type { AppRole, SessionUser } from "./types";

type AuthContextValue = {
  session: SessionUser | null;
  ready: boolean;
  login: (session: SessionUser) => void;
  logout: () => Promise<void>;
  homePath: string;
  canAccess: (roles: AppRole[]) => boolean;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [session, setSession] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);

  const resolveSession = useCallback(async () => {
    try {
      const next = await readServerSession();
      setSession((prev) => {
        if (
          prev &&
          next &&
          prev.id === next.id &&
          prev.role === next.role &&
          prev.schoolId === next.schoolId
        ) {
          return prev;
        }
        return next;
      });
      setReady(true);
      return next;
    } catch {
      setReady(true);
      return null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void readServerSession()
      .then((next) => {
        if (cancelled) return;
        setSession((prev) => {
          if (
            prev &&
            next &&
            prev.id === next.id &&
            prev.role === next.role &&
            prev.schoolId === next.schoolId
          ) {
            return prev;
          }
          return next;
        });
        setReady(true);
      })
      .catch(() => {
        if (cancelled) return;
        setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  useEffect(() => {
    const sync = () => {
      if (document.visibilityState === "hidden") return;
      void resolveSession();
    };
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [resolveSession]);

  const login = useCallback((next: SessionUser) => {
    setSession(next);
    setReady(true);
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutWithApi();
    } finally {
      setSession(null);
      setReady(true);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session: ready ? session : null,
      ready,
      login,
      logout,
      homePath: ready && session ? ROLE_HOME[session.role] : "/",
      canAccess: (roles) => Boolean(ready && session && roles.includes(session.role)),
    }),
    [session, ready, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
