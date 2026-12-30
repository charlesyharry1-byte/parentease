"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Clock3,
  FileSpreadsheet,
  LayoutDashboard,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { RequireRole } from "@/components/RequireRole";

const ADMIN_NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/students", label: "Students", icon: Users },
  { href: "/admin/import", label: "Import", icon: FileSpreadsheet },
  { href: "/admin/billing", label: "Billing", icon: Wallet },
  { href: "/admin/staff", label: "Staff", icon: ShieldCheck },
  { href: "/admin/cron", label: "Jobs", icon: Clock3 },
] as const;

function isActive(pathname: string, href: string) {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <RequireRole roles={["admin"]}>
      <div className="lg:flex lg:items-start lg:gap-6">
        <aside className="no-print mb-4 hidden lg:block lg:w-64 lg:shrink-0">
          <nav className="sticky top-28 space-y-1 rounded-[1.5rem] bg-white p-3 shadow-sm">
            <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
              Admin desk
            </p>
            {ADMIN_NAV.map((item) => {
              const Icon = item.icon;
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-semibold ${
                    active ? "bg-[#3B0764] text-white" : "text-[#3B0764] hover:bg-[#F5F3FF]"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>

      <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-white/70 bg-white/90 px-2 pb-[env(safe-area-inset-bottom)] pt-1 shadow-[0_-8px_24px_rgb(59_7_100_/_0.08)] backdrop-blur-xl lg:hidden">
        <div className="grid grid-cols-6 px-1">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`tap flex flex-col items-center justify-center gap-1 rounded-2xl px-1 py-2 text-[10px] font-semibold ${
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
    </RequireRole>
  );
}
