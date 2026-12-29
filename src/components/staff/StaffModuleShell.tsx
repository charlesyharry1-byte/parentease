"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { RequireRole } from "@/components/RequireRole";
import type { AppRole } from "@/lib/types";

export type StaffNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

function isActive(pathname: string, href: string, homeHref: string) {
  if (href === homeHref) return pathname === homeHref;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function StaffModuleShell({
  roles,
  deskLabel,
  homeHref,
  nav,
  children,
}: {
  roles: AppRole[];
  deskLabel: string;
  homeHref: string;
  nav: readonly StaffNavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const columns = Math.max(nav.length, 1);

  return (
    <RequireRole roles={roles}>
      <div className="lg:flex lg:items-start lg:gap-6">
        <aside className="no-print mb-4 hidden lg:block lg:w-64 lg:shrink-0">
          <nav className="sticky top-28 space-y-1 rounded-[1.5rem] bg-white p-3 shadow-sm">
            <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
              {deskLabel}
            </p>
            {nav.map((item) => {
              const Icon = item.icon;
              const active = isActive(pathname, item.href, homeHref);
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
        <div className="min-w-0 flex-1">{children}</div>
      </div>

      <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-white/70 bg-white/90 px-2 pb-[env(safe-area-inset-bottom)] pt-1 shadow-[0_-8px_24px_rgb(59_7_100_/_0.08)] backdrop-blur-xl lg:hidden">
        <div
          className="grid px-1"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {nav.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item.href, homeHref);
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
    </RequireRole>
  );
}
