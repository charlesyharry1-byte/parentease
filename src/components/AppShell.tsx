"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LogOut } from "lucide-react";
import { ParentEaseLogo } from "./ParentEaseLogo";
import {
  ParentNotificationBell,
  ParentNotificationProvider,
} from "./parent/ParentNotificationCenter";
import { ToastHost } from "./ToastHost";
import { WhatsAppPreview } from "./WhatsAppPreview";
import { ROLE_HOME, ROLE_LABELS } from "@/lib/constants";
import { requiredRoleForPath } from "@/lib/auth-token";
import { useAuth } from "@/lib/auth-context";
import { useData } from "@/lib/data-context";
import { schoolDisplayLine } from "@/lib/school-profile";
import type { AppRole } from "@/lib/types";

const NAV: Record<AppRole, { href: string; label: string }[]> = {
  admin: [],
  gate: [],
  driver: [],
  teacher: [],
  parent: [],
};

function isModulePath(pathname: string) {
  return Boolean(requiredRoleForPath(pathname));
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { session, ready: authReady, logout } = useAuth();
  const { error, ready, loading, refresh, schoolProfile } = useData();
  const isLogin = pathname === "/";
  const [mounted, setMounted] = useState(false);
  const expectedRole = requiredRoleForPath(pathname);
  const moduleLayoutOwnsNav = Boolean(session);

  useEffect(() => {
    const timer = window.setTimeout(() => setMounted(true), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!session && !isLogin) {
      router.replace("/");
      return;
    }
    if (session && isLogin) {
      router.replace(ROLE_HOME[session.role]);
      return;
    }
    if (session && expectedRole && session.role !== expectedRole) {
      router.replace(ROLE_HOME[session.role]);
    }
  }, [authReady, session, isLogin, router, expectedRole]);

  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
  }, [pathname, ready, refresh, session?.role]);

  const sessionReady = Boolean(mounted && authReady);
  const signedIn = Boolean(sessionReady && session);
  const roleMatchesRoute = Boolean(
    session && (!expectedRole || session.role === expectedRole),
  );
  const nav = signedIn && session && roleMatchesRoute ? NAV[session.role] : [];
  const showModule = Boolean(
    isLogin || (sessionReady && session && roleMatchesRoute),
  );

  function handleLogout() {
    void logout().finally(() => {
      router.replace("/");
    });
  }

  if (!mounted || (!isLogin && !authReady) || (isModulePath(pathname) && !showModule)) {
    return <div className="min-h-dvh bg-[#F8F5FF]" />;
  }

  const shell = (
    <div className="min-h-dvh bg-[#F8F5FF] text-ink lg:bg-[#F4F0FF]">
      {signedIn && session && !moduleLayoutOwnsNav ? (
        <aside className="no-print fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-gradient-to-b from-[#2E1065] to-[#4C1D95] px-5 py-6 text-white lg:flex">
          <Link href={ROLE_HOME[session.role]} className="inline-flex items-center">
            <ParentEaseLogo variant="neutral" />
          </Link>
          <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">
            {ROLE_LABELS[session.role]}
          </p>
          <p className="mt-1 truncate text-sm font-semibold">{session.name}</p>
          <p className="mt-1 text-xs leading-4 text-[#6EE7B7]">
            {schoolDisplayLine(schoolProfile)}
          </p>
          <nav className="mt-8 flex flex-1 flex-col gap-1">
            {nav.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-semibold ${
                    active ? "bg-white text-[#3B0764]" : "text-white/85 hover:bg-white/10"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-white/10 px-3 py-3 text-sm font-semibold text-white hover:bg-white/15"
          >
            <LogOut className="h-4 w-4" />
            Switch Role
          </button>
        </aside>
      ) : null}

      <div
        className={`flex min-h-dvh flex-col ${
          signedIn && !moduleLayoutOwnsNav ? "lg:pl-64" : ""
        }`}
      >
        <header className="no-print sticky top-0 z-30 bg-gradient-to-r from-[#2E1065] to-[#4C1D95] px-4 py-3 text-white lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <Link href={signedIn && session ? ROLE_HOME[session.role] : "/"} className="flex items-center">
              <ParentEaseLogo variant="neutral" />
            </Link>
            {signedIn ? (
              <div className="flex items-center gap-2">
                {session?.role === "parent" ? <ParentNotificationBell /> : null}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="tap inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 text-xs font-semibold text-white"
                >
                  <LogOut className="h-4 w-4" />
                  Switch Role
                </button>
              </div>
            ) : (
              <span className="rounded-full bg-[#10B981] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">
                {loading ? "Syncing" : "Live"}
              </span>
            )}
          </div>
          {signedIn && session ? (
            <div className="mt-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/75">
                {ROLE_LABELS[session.role]} · {session.name}
              </p>
              <p className="text-xs font-semibold leading-4 text-[#6EE7B7]">
                {schoolDisplayLine(schoolProfile)}
              </p>
            </div>
          ) : (
            <p className="mt-2 text-xs font-semibold leading-4 text-[#6EE7B7]">
              {schoolDisplayLine(schoolProfile)}
            </p>
          )}
        </header>

        <header className="no-print sticky top-0 z-20 hidden border-b border-[#3B0764]/10 bg-white/90 px-6 py-4 backdrop-blur-xl lg:block">
          <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4">
            {signedIn && session ? (
              <div className="flex items-center gap-4">
                {moduleLayoutOwnsNav ? (
                  <Link href={ROLE_HOME[session.role]} className="inline-flex items-center">
                    <ParentEaseLogo variant="default" />
                  </Link>
                ) : null}
                <div>
                  <p className="text-sm font-semibold text-[#3B0764]">
                    {ROLE_LABELS[session.role]} · {session.name}
                  </p>
                  <p className="text-xs font-semibold text-[#0F766E]">
                    {schoolDisplayLine(schoolProfile)}
                  </p>
                </div>
              </div>
            ) : (
              <Link href="/" className="inline-flex items-center">
                <ParentEaseLogo variant="default" />
              </Link>
            )}
            <div className="flex items-center gap-3">
              {signedIn && session?.role === "parent" ? (
                <ParentNotificationBell tone="dark" />
              ) : null}
              <span className="rounded-full bg-[#0D9488] px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">
                {loading ? "Syncing" : "Live desk"}
              </span>
              {signedIn && moduleLayoutOwnsNav ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#3B0764] px-3 py-2 text-sm font-semibold text-white"
                >
                  <LogOut className="h-4 w-4" />
                  Switch Role
                </button>
              ) : null}
            </div>
          </div>
        </header>

        {error ? (
          <div className="no-print px-4 pt-3 lg:px-6">
            <div className="mx-auto max-w-7xl rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 shadow-sm">
              {error}
            </div>
          </div>
        ) : null}

        {!ready && !isLogin ? (
          <div className="no-print px-4 pt-3 text-center text-sm text-muted lg:px-6">
            Connecting to the live school database…
          </div>
        ) : null}

        <main
          className={`flex-1 px-4 py-4 lg:px-6 lg:py-6 ${
            signedIn ? "safe-bottom lg:pb-8" : "pb-8"
          }`}
        >
          <div className="mx-auto w-full max-w-7xl">{showModule ? children : null}</div>
        </main>
      </div>

      {signedIn && nav.length > 0 ? (
        <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-white/70 bg-white/90 px-2 pb-[env(safe-area-inset-bottom)] pt-1 shadow-[0_-8px_24px_rgb(59_7_100_/_0.08)] backdrop-blur-xl lg:hidden">
          <div
            className="grid px-1"
            style={{ gridTemplateColumns: `repeat(${Math.max(nav.length, 1)}, minmax(0, 1fr))` }}
          >
            {nav.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`tap flex flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2 text-[11px] font-semibold ${
                    active ? "bg-[#3B0764] text-white" : "text-[#3B0764]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      ) : null}

      <WhatsAppPreview />
      <ToastHost />
    </div>
  );

  if (signedIn && session?.role === "parent") {
    return <ParentNotificationProvider>{shell}</ParentNotificationProvider>;
  }

  return shell;
}
