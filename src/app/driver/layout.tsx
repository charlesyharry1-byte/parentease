import { DriverShell } from "@/components/driver/DriverShell";
import { requireModuleRole } from "@/lib/require-module";

export default async function DriverLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireModuleRole("driver");
  return <DriverShell>{children}</DriverShell>;
}
