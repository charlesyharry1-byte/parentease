"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  GraduationCap,
  LayoutDashboard,
  ScanLine,
  Users,
} from "lucide-react";
import { Logo } from "./Logo";
import { ToastHost } from "./ToastHost";
import { WhatsAppPreview } from "./WhatsAppPreview";
import { useData } from "@/lib/data-context";

const NAV = [
  { href: "/admin", label: "Admin", icon: LayoutDashboard },
  { href: "/scanner", label: "Scanner", icon: ScanLine },
  { href: "/teacher", label: "Care", icon: GraduationCap },
  { href: "/parent", label: "Parent", icon: Users },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { error, ready, loading } = useData();
  const isLanding = pathname === "/";

  return (
    <div className="min-h-full bg-[#F5F3FF]/60">
      <header className="no-print sticky top-0 z-30 bg-gradient-to-r from-[#2E1065] via-[#4C1D95] to-[#3B0764] shadow-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="flex items-center">
            <Logo framed="nav" className="h-12 w-auto md:h-14" preload />
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map((item) => {
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-3 py-2 text-sm font-semibold transition ${
                    active
                      ? "bg-white/15 text-white font-semibold"
                      : "text-white hover:bg-white/10"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <span className="rounded-full bg-[#0D9488] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">
            {loading ? "Syncing" : "Live"}
          </span>
        </div>
      </header>

      {error ? (
        <div className="no-print mx-auto max-w-5xl px-4 pt-3">
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 shadow-sm">
            {error}
          </div>
        </div>
      ) : null}

      {!ready && !isLanding ? (
        <div className="no-print mx-auto max-w-5xl px-4 pt-3 text-center text-sm text-muted">
          Connecting to the live school database…
        </div>
      ) : null}

      <main className={`mx-auto max-w-5xl px-4 py-5 ${isLanding ? "pb-8" : "safe-bottom"}`}>
        {children}
      </main>

      {!isLanding ? (
        <nav className="no-print fixed inset-x-0 bottom-0 z-30 bg-gradient-to-r from-[#2E1065] via-[#4C1D95] to-[#3B0764] shadow-md md:hidden">
          <div className="mx-auto grid max-w-5xl grid-cols-4 px-2 pb-[env(safe-area-inset-bottom)] pt-1">
            {NAV.map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex flex-col items-center gap-1 rounded-2xl px-2 py-2 text-[11px] font-semibold transition ${
                    active ? "bg-white/15 text-white" : "text-white/80"
                  }`}
                >
                  <Icon className={`h-5 w-5 ${active ? "text-white" : "text-white/80"}`} />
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
}
