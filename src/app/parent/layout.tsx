import { ParentShell } from "@/components/parent/ParentShell";
import { requireModuleRole } from "@/lib/require-module";

export default async function ParentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireModuleRole("parent");
  return <ParentShell>{children}</ParentShell>;
}
