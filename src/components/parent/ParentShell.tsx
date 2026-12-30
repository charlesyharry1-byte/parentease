"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, MapPinned, QrCode, UserRound } from "lucide-react";
import { RequireRole } from "@/components/RequireRole";
import { ParentPortalProvider, useParentPortal } from "@/lib/parent-portal-context";

const PARENT_NAV = [
  { href: "/parent", label: "Live", icon: MapPinned },
  { href: "/parent/pickup", label: "Pickup", icon: QrCode },
  { href: "/parent/digests", label: "Digests", icon: BookOpen },
  { href: "/parent/profile", label: "Profile", icon: UserRound },
] as const;

function isActive(pathname: string, href: string) {
  if (href === "/parent") return pathname === "/parent";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function ParentChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { children: kids, selectedId, setSelectedId } = useParentPortal();

  return (
    <div className="space-y-4">
      {kids.length > 1 ? (
        <section className="rounded-[1.5rem] bg-white p-3 shadow-sm">
          <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
            Switch child
          </p>
          <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
            {kids.map((child) => {
              const active = child.id === selectedId;
              return (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => setSelectedId(child.id)}
                  className={`tap shrink-0 rounded-2xl px-4 text-sm font-semibold ${
                    active ? "bg-[#3B0764] text-white" : "bg-[#F5F3FF] text-[#3B0764]"
                  }`}
                >
                  {child.full_name}
                </button>
              );
            })}
          </div>
        </section>
      ) : kids.length === 1 ? (
        <section className="rounded-[1.5rem] bg-white px-4 py-3 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
            Viewing
          </p>
          <p className="font-bold">{kids[0]?.full_name}</p>
        </section>
      ) : null}

      <nav className="no-print hidden gap-2 lg:flex">
        {PARENT_NAV.map((item) => {
          const Icon = item.icon;
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold ${
                active ? "bg-[#3B0764] text-white" : "bg-white text-[#3B0764] shadow-sm"
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {children}

      <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-white/70 bg-white/90 px-2 pb-[env(safe-area-inset-bottom)] pt-1 shadow-[0_-8px_24px_rgb(59_7_100_/_0.08)] backdrop-blur-xl lg:hidden">
        <div className="grid grid-cols-4 px-1">
          {PARENT_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item.href);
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
    </div>
  );
}

export function ParentShell({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole roles={["parent"]}>
      <ParentPortalProvider>
        <ParentChrome>{children}</ParentChrome>
      </ParentPortalProvider>
    </RequireRole>
  );
}
