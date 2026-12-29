import { SCHOOL_NAME, SCAN_ACTION_LABELS } from "./constants";
import { formatDateTime, formatNaira, formatTime } from "./format";
import type { CareLog, ScanLog, Student } from "./types";

export function morningCheckInMessage(student: Student, at: string): string {
  return [
    `ParentEase Alert ✅`,
    ``,
    `${student.full_name} has arrived safely at school.`,
    ``,
    `📍 Main Gate`,
    `🕒 ${formatDateTime(at)}`,
    `🏫 ${SCAN_ACTION_LABELS.morning_checkin}`,
    `📚 ${student.section}`,
    ``,
    `— ${SCHOOL_NAME}`,
  ].join("\n");
}

export function busBoardingMessage(student: Student, at: string): string {
  const route = student.bus_route || "School Bus";
  return [
    `ParentEase Alert 🚌`,
    ``,
    `${student.full_name} has boarded the school bus.`,
    ``,
    `📍 ${route}`,
    `🕒 ${formatDateTime(at)}`,
    `🚌 ${SCAN_ACTION_LABELS.bus_boarding}`,
    `📚 ${student.section}`,
    ``,
    `— ${SCHOOL_NAME}`,
  ].join("\n");
}

export function pickupReleaseMessage(
  student: Student,
  at: string,
  pickedUpBy: string,
): string {
  return [
    `ParentEase Alert 🚸`,
    ``,
    `${student.full_name} has been released for pickup.`,
    ``,
    `👤 Picked up by: ${pickedUpBy}`,
    `📍 Main Gate`,
    `🕒 ${formatDateTime(at)}`,
    `📚 ${student.section}`,
    ``,
    `Please keep this message for your records.`,
    ``,
    `— ${SCHOOL_NAME}`,
  ].join("\n");
}

export function feeReminderMessage(student: Student): string {
  return [
    `ParentEase Fee Reminder`,
    ``,
    `Dear ${student.parent_name},`,
    ``,
    `This is a friendly reminder from ${SCHOOL_NAME}.`,
    ``,
    `${student.full_name} (${student.section}) has an outstanding school fee balance of ${formatNaira(student.fee_balance)} for this term.`,
    `Term fee: ${formatNaira(student.term_fee)}`,
    `Amount paid: ${formatNaira(student.term_fee - student.fee_balance)}`,
    ``,
    `Kindly complete payment at your earliest convenience.`,
    ``,
    `Thank you,`,
    `ParentEase`,
  ].join("\n");
}

export function sickBayAlertMessage(
  student: Student,
  temperature: number | null,
  note: string,
  at: string,
): string {
  return [
    `ParentEase URGENT Sick-Bay Alert 🚨`,
    ``,
    `${student.full_name} (${student.section}) needs medical attention.`,
    ``,
    temperature != null ? `🌡️ Temperature: ${temperature.toFixed(1)}°C` : null,
    note ? `📝 Note: ${note}` : null,
    `🕒 ${formatDateTime(at)}`,
    ``,
    `Please call the school office immediately.`,
    ``,
    `— ${SCHOOL_NAME}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function careUpdateMessage(
  student: Student,
  action: string,
  at: string,
): string {
  return [
    `ParentEase Care Update`,
    ``,
    `${student.full_name} · ${student.section}`,
    `${action}`,
    `🕒 ${formatTime(at)}`,
    ``,
    `— ${SCHOOL_NAME}`,
  ].join("\n");
}

export function endOfDayDigestMessage(
  student: Student,
  logs: CareLog[],
): string {
  const lines = logs
    .slice()
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((log) => {
      return `• ${formatTime(log.created_at)}  ${log.action}`;
    });

  return [
    `ParentEase End-of-Day Digest 🌙`,
    ``,
    `Dear ${student.parent_name},`,
    ``,
    `Here is ${student.full_name}'s care summary for today (${student.section}):`,
    ``,
    lines.length ? lines.join("\n") : "No care logs were recorded today.",
    ``,
    `Thank you for trusting ${SCHOOL_NAME}.`,
    `ParentEase`,
  ].join("\n");
}

export function scanMessage(
  student: Student,
  log: Pick<ScanLog, "action" | "created_at" | "picked_up_by">,
): string {
  if (log.action === "morning_checkin") {
    return morningCheckInMessage(student, log.created_at);
  }
  if (log.action === "bus_boarding") {
    return busBoardingMessage(student, log.created_at);
  }
  return pickupReleaseMessage(
    student,
    log.created_at,
    log.picked_up_by || "Authorized pickup person",
  );
}
