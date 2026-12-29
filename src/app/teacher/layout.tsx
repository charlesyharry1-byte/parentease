import { TeacherShell } from "@/components/teacher/TeacherShell";
import { requireModuleRole } from "@/lib/require-module";

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireModuleRole("teacher");
  return <TeacherShell>{children}</TeacherShell>;
}
