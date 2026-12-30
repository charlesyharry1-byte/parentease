import {
  BATCH_CARE_ACTIONS,
  CARE_EMOJI_PRESETS,
  CUSTODY,
  PRIMARY_ACADEMIC_PRESETS,
  PRIMARY_ATTENDANCE_PRESETS,
  PRIMARY_BATCH_ACTIONS,
  PRIMARY_WELLNESS_PRESETS,
  SECONDARY_ATTENDANCE_PRESETS,
  SECONDARY_BATCH_ACTIONS,
  SECONDARY_CONDUCT_PRESETS,
  type CarePreset,
} from "@/lib/constants";
import { isAtEntrance, isInClass, isPickedUp } from "@/lib/custody";
import { isToday } from "@/lib/format";
import type { CareLog, ClassBand, Student } from "@/lib/types";

export type TeacherLogChipGroup = {
  title: string;
  presets: CarePreset[];
};

export function isPresentInClass(student: Student): boolean {
  if (isPickedUp(student.custody_status)) return false;
  if (student.custody_status === CUSTODY.home) return false;
  return isInClass(student.custody_status);
}

export function isWaitingAtEntrance(student: Student): boolean {
  return isAtEntrance(student.custody_status);
}

export function batchActionsFor(band: ClassBand) {
  if (band === "primary") return PRIMARY_BATCH_ACTIONS;
  if (band === "secondary") return SECONDARY_BATCH_ACTIONS;
  return BATCH_CARE_ACTIONS;
}

export function logChipGroupsFor(band: ClassBand): TeacherLogChipGroup[] {
  if (band === "primary") {
    return [
      {
        title: "Classwork",
        presets: PRIMARY_ACADEMIC_PRESETS.filter((preset) =>
          ["Classwork Completed", "Great Participation"].includes(preset.label),
        ),
      },
      {
        title: "Homework",
        presets: PRIMARY_ACADEMIC_PRESETS.filter((preset) =>
          ["Homework Assigned", "Missed Homework"].includes(preset.label),
        ),
      },
      {
        title: "Attendance",
        presets: PRIMARY_ATTENDANCE_PRESETS ?? [
          { emoji: "✅", label: "Present in Class", action: "✅ Present in Class", category: "attendance" },
          { emoji: "⏰", label: "Late to Class", action: "⏰ Late to Class", category: "attendance" },
        ],
      },
      { title: "Conduct", presets: PRIMARY_WELLNESS_PRESETS },
    ];
  }
  if (band === "secondary") {
    return [
      {
        title: "Classwork",
        presets: SECONDARY_ATTENDANCE_PRESETS.filter(
          (preset) => preset.label === "Continuous Assessment / Test Today",
        ),
      },
      {
        title: "Homework",
        presets: SECONDARY_ATTENDANCE_PRESETS.filter((preset) =>
          ["Assignment Submitted", "Missing Assignment"].includes(preset.label),
        ),
      },
      {
        title: "Attendance",
        presets: SECONDARY_ATTENDANCE_PRESETS.filter(
          (preset) => preset.category === "attendance",
        ),
      },
      { title: "Conduct", presets: SECONDARY_CONDUCT_PRESETS },
    ];
  }
  return [
    { title: "Feeding", presets: CARE_EMOJI_PRESETS.feeding },
    { title: "Nap", presets: CARE_EMOJI_PRESETS.sleep },
    { title: "Diaper / Potty", presets: CARE_EMOJI_PRESETS.hygiene },
    { title: "Mood", presets: CARE_EMOJI_PRESETS.mood },
  ];
}

export function todayClassLogs(careLogs: CareLog[], studentId: string): CareLog[] {
  return careLogs
    .filter(
      (log) =>
        log.student_id === studentId &&
        log.category !== "digest" &&
        isToday(log.created_at),
    )
    .slice()
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export function digestSentToday(careLogs: CareLog[], studentId: string): boolean {
  return careLogs.some(
    (log) =>
      log.student_id === studentId &&
      log.category === "digest" &&
      isToday(log.created_at),
  );
}

export function notePlaceholderFor(band: ClassBand): string {
  if (band === "creche") return "e.g. Ate full jollof rice";
  if (band === "secondary") return "e.g. Assignment: English Essay 2";
  return "e.g. Homework: Math Ex. 4";
}

export function noteCategoryFor(band: ClassBand): CareLog["category"] {
  if (band === "creche") return "mood_learning";
  return "academics";
}
