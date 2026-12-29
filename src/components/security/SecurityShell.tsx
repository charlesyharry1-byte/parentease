"use client";

import { ClipboardList, DoorOpen, ScanLine } from "lucide-react";
import { StaffModuleShell } from "@/components/staff/StaffModuleShell";

const SECURITY_NAV = [
  { href: "/security", label: "Entrance", icon: ScanLine },
  { href: "/security/pickup", label: "Pickup", icon: DoorOpen },
  { href: "/security/logs", label: "Logs", icon: ClipboardList },
] as const;

export function SecurityShell({ children }: { children: React.ReactNode }) {
  return (
    <StaffModuleShell
      roles={["gate"]}
      deskLabel="Gate security desk"
      homeHref="/security"
      nav={SECURITY_NAV}
    >
      {children}
    </StaffModuleShell>
  );
}
