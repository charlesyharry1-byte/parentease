import {
  BATCH_CARE_ACTIONS,
  CUSTODY,
  PRIMARY_BATCH_ACTIONS,
  SECONDARY_BATCH_ACTIONS,
} from "@/lib/constants";
import { isAtEntrance, isInClass, isPickedUp } from "@/lib/custody";
import type { ClassBand, Student } from "@/lib/types";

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
