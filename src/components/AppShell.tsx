"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import {
  Bus,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  ScanLine,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Logo } from "./Logo";
import { ToastHost } from "./ToastHost";
import { WhatsAppPreview } from "./WhatsAppPreview";
import { ROLE_HOME, ROLE_LABELS } from "@/lib/constants";
import { useAuth } from "@/lib/auth-context";
import { useData } from "@/lib/data-context";
import { schoolDisplayLine } from "@/lib/school-profile";
import type { AppRole } from "@/lib/types";

const NAV: Record<AppRole, { href: string; label: string; icon: typeof Bus }[]> = {
  admin: [
    { href: "/admin", label: "Control", icon: LayoutDashboard },
    { href: "/admin#students", label: "Students", icon: Users },
    { href: "/admin#staff", label: "Staff", icon: ShieldCheck },
  ],
  gate: [{ href: "/security", label: "Gate", icon: ScanLine }],
  driver: [{ href: "/driver", label: "Bus Route", icon: Bus }],
  teacher: [{ href: "/teacher", label: "Class", icon: GraduationCap }],
  parent: [{ href: "/parent", label: "My Child", icon: Users }],
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { session, ready: authReady, logout } = useAuth();
  const { error, ready, loading, refresh, schoolProfile } = useData();
  const isLogin = pathname === "/";

  useEffect(() => {
    if (!authReady) return;
    if (!session && !isLogin) {
      router.replace("/");
      return;
    }
    if (session && isLogin) {
      router.replace(ROLE_HOME[session.role]);
    }
  }, [authReady, session, isLogin, router]);

  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
  }, [pathname, ready, refresh, session?.role]);

  const nav = session ? NAV[session.role] : [];

  return (
    <div className="min-h-dvh bg-[#1a0b2e] md:px-4 md:py-5">
      <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col bg-[#F8F5FF] md:min-h-[calc(100dvh-2.5rem)] md:overflow-hidden md:rounded-[2rem] md:shadow-2xl md:ring-1 md:ring-white/10">
        <header className="no-print glass-header sticky top-0 z-30 border-b border-white/60 px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <Link href={session ? ROLE_HOME[session.role] : "/"} className="flex items-center">
              <Logo framed="nav" className="h-10 w-auto" preload />
            </Link>
            {session ? (
              <button
                type="button"
                onClick={() => {
                  logout();
                  router.replace("/");
                }}
                className="tap inline-flex items-center gap-1.5 rounded-full bg-[#3B0764] px-3 text-xs font-semibold text-white shadow-sm"
              >
                <LogOut className="h-4 w-4" />
                Switch Role
              </button>
            ) : (
              <span className="rounded-full bg-[#0D9488] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">
                {loading ? "Syncing" : "Live"}
              </span>
            )}
          </div>
          {session ? (
            <div className="mt-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#3B0764]">
                {ROLE_LABELS[session.role]} · {session.name}
              </p>
              <p className="truncate text-xs font-semibold text-[#0F766E]">
                {schoolDisplayLine(schoolProfile)}
              </p>
            </div>
          ) : (
            <p className="mt-2 truncate text-xs font-semibold text-[#0F766E]">
              {schoolDisplayLine(schoolProfile)}
            </p>
          )}
        </header>

        {error ? (
          <div className="no-print px-4 pt-3">
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 shadow-sm">
              {error}
            </div>
          </div>
        ) : null}

        {!ready && !isLogin ? (
          <div className="no-print px-4 pt-3 text-center text-sm text-muted">
            Connecting to the live school database…
          </div>
        ) : null}

        <main className={`flex-1 px-4 py-4 ${session ? "safe-bottom" : "pb-8"}`}>
          {children}
        </main>

        {session && nav.length > 0 ? (
          <nav className="no-print fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md border-t border-white/70 bg-white/90 px-2 pb-[env(safe-area-inset-bottom)] pt-1 shadow-[0_-8px_24px_rgb(59_7_100_/_0.08)] backdrop-blur-xl md:absolute">
            <div
              className="grid px-1"
              style={{ gridTemplateColumns: `repeat(${Math.max(nav.length, 1)}, minmax(0, 1fr))` }}
            >
              {nav.map((item) => {
                const Icon = item.icon;
                const active = pathname.startsWith(item.href.split("#")[0]);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`tap flex flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2 text-[11px] font-semibold ${
                      active ? "bg-[#3B0764] text-white" : "text-[#3B0764]"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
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
    </div>
  );
}
