import { requireModuleRole } from "@/lib/require-module";

export default async function ScannerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireModuleRole("gate");
  return children;
}
