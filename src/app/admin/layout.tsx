import { AdminShell } from "@/components/admin/AdminShell";
import { requireModuleRole } from "@/lib/require-module";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireModuleRole("admin");
  return <AdminShell>{children}</AdminShell>;
}
