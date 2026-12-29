import { requireModuleRole } from "@/lib/require-module";

export default async function SecurityLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireModuleRole("gate");
  return children;
}
