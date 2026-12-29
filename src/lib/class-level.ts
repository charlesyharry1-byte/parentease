import type { ClassBand, Section, Student } from "./types";

export const CLASS_BAND_TABS: { id: ClassBand; label: string; copy: string }[] = [
  {
    id: "creche",
    label: "Crèche & Nursery",
    copy: "Feeding, naps, hygiene, mood, and temperature checks.",
  },
  {
    id: "primary",
    label: "Primary (Basic 1-6)",
    copy: "Classwork, homework, lunch, sick-bay, and conduct.",
  },
  {
    id: "secondary",
    label: "Secondary (JSS1-SS3)",
    copy: "Attendance, assignments, conduct, clinic visits, and exeats.",
  },
];

export function classBand(section: Section): ClassBand {
  if (section === "Crèche" || section === "Nursery 1-2") return "creche";
  if (section === "Secondary") return "secondary";
  return "primary";
}

export function sectionsForBand(band: ClassBand): Section[] {
  if (band === "creche") return ["Crèche", "Nursery 1-2"];
  if (band === "primary") return ["Lower Primary 1-3", "Upper Primary"];
  return ["Secondary"];
}

export function isSelfDismissEligible(section: Section): boolean {
  return section === "Upper Primary" || section === "Secondary";
}

export function canSelfDismissAtGate(student: Student): boolean {
  return Boolean(student.can_self_dismiss) && isSelfDismissEligible(student.section);
}

export function classBandLabel(band: ClassBand): string {
  return CLASS_BAND_TABS.find((tab) => tab.id === band)?.label || "Class";
}
