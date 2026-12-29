import { SCHOOL_NAME, SCAN_ACTION_LABELS } from "./constants";
import { formatDateTime, formatNaira, formatTime } from "./format";
import type { CareLog, PickupPass, ScanLog, Student } from "./types";

export function morningCheckInMessage(student: Student, at: string): string {
  return [
    `ParentEase Alert ✅`,
    ``,
    `${student.full_name} has arrived safely at school.`,
    ``,
    `📍 Main Gate`,
    `🕒 ${formatDateTime(at)}`,
    `🏫 ${SCAN_ACTION_LABELS.walkin_checkin}`,
    `📚 ${student.section}`,
    ``,
    `— ${SCHOOL_NAME}`,
  ].join("\n");
}

export function busBoardingMessage(
  student: Student,
  at: string,
  driverName?: string,
): string {
  const route = student.bus_route || "School Bus";
  return [
    `ParentEase Alert 🚌`,
    ``,
    `${student.full_name} has boarded the school bus.`,
    ``,
    `📍 ${route}`,
    driverName ? `👤 Driver: ${driverName}` : null,
    `🕒 ${formatDateTime(at)}`,
    `🚌 Morning pickup · In Transit`,
    `📚 ${student.section}`,
    ``,
    `— ${SCHOOL_NAME}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function gateHandoverMessage(
  student: Student,
  at: string,
  holder: string,
): string {
  return [
    `ParentEase Alert ✅`,
    ``,
    `${student.full_name} has been handed over at the school gate.`,
    ``,
    `👤 From: ${holder}`,
    `📍 Main Gate`,
    `🕒 ${formatDateTime(at)}`,
    `🏫 At School (Gate Handover)`,
    `📚 ${student.section}`,
    ``,
    `— ${SCHOOL_NAME}`,
  ].join("\n");
}

export function afternoonBusMessage(
  student: Student,
  at: string,
  driverName: string,
): string {
  return [
    `ParentEase Alert 🚌`,
    ``,
    `${student.full_name} has boarded the afternoon school bus.`,
    ``,
    `👤 Driver: ${driverName}`,
    `📍 ${student.bus_route || "School Bus"}`,
    `🕒 ${formatDateTime(at)}`,
    ``,
    `— ${SCHOOL_NAME}`,
  ].join("\n");
}

export function homeDropOffMessage(
  student: Student,
  at: string,
  driverName: string,
): string {
  return [
    `ParentEase Alert 🏠`,
    ``,
    `${student.full_name} has been dropped off at home.`,
    ``,
    `👤 Driver: ${driverName}`,
    `🕒 ${formatDateTime(at)}`,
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

export function pickupPassMessage(student: Student, pass: PickupPass): string {
  return [
    `ParentEase Pickup Assistant Pass`,
    ``,
    `${pass.name} (${pass.relationship}) is authorized to collect ${student.full_name} today.`,
    ``,
    `📱 Phone: ${pass.phone}`,
    `🔐 Gate PIN: ${pass.pin}`,
    `📅 Valid: ${pass.valid_on} only`,
    ``,
    `Show the QR pass at the school gate.`,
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
    .filter((log) => log.category !== "digest")
    .slice()
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((log) => {
      return `• ${formatTime(log.created_at)}  ${log.action}`;
    });

  return [
    `ParentEase Daily Care Digest 🌙`,
    ``,
    `Dear ${student.parent_name},`,
    ``,
    `Here is ${student.full_name}'s care summary for today (${student.section}):`,
    `Current custody: ${student.custody_status}`,
    ``,
    lines.length ? lines.join("\n") : "No care logs were recorded today.",
    ``,
    `Thank you for trusting ${SCHOOL_NAME}.`,
    `ParentEase`,
  ].join("\n");
}

export function parentLoginOtpMessage(otp: string): string {
  return [
    `ParentEase Parent Login`,
    ``,
    `Your one-time login code is ${otp}.`,
    `This code expires after you sign in.`,
    ``,
    `— ${SCHOOL_NAME}`,
  ].join("\n");
}

export function scanMessage(
  student: Student,
  log: Pick<ScanLog, "action" | "created_at" | "picked_up_by">,
): string {
  if (log.action === "morning_checkin" || log.action === "walkin_checkin") {
    return morningCheckInMessage(student, log.created_at);
  }
  if (log.action === "bus_boarding" || log.action === "morning_bus_pickup") {
    return busBoardingMessage(student, log.created_at, log.picked_up_by || undefined);
  }
  if (log.action === "bus_gate_handover") {
    return gateHandoverMessage(
      student,
      log.created_at,
      log.picked_up_by || "School Bus Driver",
    );
  }
  if (log.action === "afternoon_bus_boarding") {
    return afternoonBusMessage(
      student,
      log.created_at,
      log.picked_up_by || "School Bus Driver",
    );
  }
  if (log.action === "home_dropoff") {
    return homeDropOffMessage(
      student,
      log.created_at,
      log.picked_up_by || "School Bus Driver",
    );
  }
  return pickupReleaseMessage(
    student,
    log.created_at,
    log.picked_up_by || "Authorized pickup person",
  );
}
