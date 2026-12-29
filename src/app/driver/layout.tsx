import { requireModuleRole } from "@/lib/require-module";

export default async function DriverLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireModuleRole("driver");
  return children;
}
