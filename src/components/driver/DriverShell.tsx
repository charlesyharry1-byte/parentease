"use client";

import { Bus, Users } from "lucide-react";
import { StaffModuleShell } from "@/components/staff/StaffModuleShell";

const DRIVER_NAV = [
  { href: "/driver", label: "Route", icon: Bus },
  { href: "/driver/manifest", label: "Manifest", icon: Users },
] as const;

export function DriverShell({ children }: { children: React.ReactNode }) {
  return (
    <StaffModuleShell
      roles={["driver"]}
      deskLabel="Bus driver desk"
      homeHref="/driver"
      nav={DRIVER_NAV}
    >
      {children}
    </StaffModuleShell>
  );
}
