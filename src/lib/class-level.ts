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

function normalizeClassName(section: Section): string {
  return String(section ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function classBand(section: Section): ClassBand {
  const value = normalizeClassName(section);
  if (
    value === "creche" ||
    value.startsWith("nursery") ||
    value.includes("playgroup") ||
    value.includes("pre-nursery") ||
    value.includes("prenursery") ||
    value.includes("kindergarten") ||
    value === "kg" ||
    value.startsWith("kg ")
  ) {
    return "creche";
  }
  if (
    value === "secondary" ||
    value.startsWith("jss") ||
    value.startsWith("ss") ||
    value.includes("junior secondary") ||
    value.includes("senior secondary")
  ) {
    return "secondary";
  }
  return "primary";
}

export function sectionsForBand(band: ClassBand): Section[] {
  if (band === "creche") return ["Crèche", "Nursery 1-2"];
  if (band === "primary") return ["Lower Primary 1-3", "Upper Primary"];
  return ["Secondary"];
}

export function isSelfDismissEligible(section: Section): boolean {
  if (section === "Upper Primary" || section === "Secondary") return true;
  const value = normalizeClassName(section);
  if (classBand(section) === "secondary") return true;
  return /(?:upper\s+primary|primary\s*[4-6]|basic\s*[4-6]|grade\s*[4-6])/.test(
    value,
  );
}

export function canSelfDismissAtGate(student: Student): boolean {
  return Boolean(student.can_self_dismiss) && isSelfDismissEligible(student.section);
}

export function classBandLabel(band: ClassBand): string {
  return CLASS_BAND_TABS.find((tab) => tab.id === band)?.label || "Class";
}
