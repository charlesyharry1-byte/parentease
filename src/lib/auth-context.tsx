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
  const [session, setSession] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void readServerSession().then((next) => {
      if (cancelled) return;
      setSession(next);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback((next: SessionUser) => {
    setSession(next);
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutWithApi();
    } finally {
      setSession(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      ready,
      login,
      logout,
      homePath: session ? ROLE_HOME[session.role] : "/",
      canAccess: (roles) => Boolean(session && roles.includes(session.role)),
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
