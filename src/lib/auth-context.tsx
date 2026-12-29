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
import { clearSession, readSession, writeSession } from "./session";
import type { AppRole, SessionUser } from "./types";

type AuthContextValue = {
  session: SessionUser | null;
  ready: boolean;
  login: (session: SessionUser) => void;
  logout: () => void;
  homePath: string;
  canAccess: (roles: AppRole[]) => boolean;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSession(readSession());
      setReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const login = useCallback((next: SessionUser) => {
    writeSession(next);
    setSession(next);
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setSession(null);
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
