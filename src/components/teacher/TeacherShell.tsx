"use client";

import { GraduationCap, MessageCircle, ScanLine } from "lucide-react";
import { StaffModuleShell } from "@/components/staff/StaffModuleShell";

const TEACHER_NAV = [
  { href: "/teacher", label: "Roster", icon: GraduationCap },
  { href: "/teacher/entrance", label: "Entrance", icon: ScanLine },
  { href: "/teacher/digests", label: "Digests", icon: MessageCircle },
] as const;

export function TeacherShell({ children }: { children: React.ReactNode }) {
  return (
    <StaffModuleShell
      roles={["teacher"]}
      deskLabel="Class teacher desk"
      homeHref="/teacher"
      nav={TEACHER_NAV}
    >
      {children}
    </StaffModuleShell>
  );
}
