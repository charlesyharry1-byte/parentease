import { classBand } from "./class-level";
import { SCAN_ACTION_LABELS } from "./constants";
import { formatDateTime, formatNaira, formatTime } from "./format";
import { getSchoolName } from "./school-profile";
import type { CareLog, PickupPass, ScanLog, Student } from "./types";

function schoolName(): string {
  return getSchoolName();
}

function messageHeader(kind: string): string[] {
  return [schoolName(), kind, ``];
}

export function morningCheckInMessage(
  student: Student,
  at: string,
  holder?: string,
): string {
  return [
    ...messageHeader(`ParentEase Alert ✅`),
    `${student.full_name} has arrived safely at school.`,
    ``,
    holder ? `👤 Received by: ${holder}` : null,
    `📍 School Entrance`,
    `🕒 ${formatDateTime(at)}`,
    `🏫 ${SCAN_ACTION_LABELS.morning_checkin}`,
    `📚 ${student.section}`,
    ``,
    `— ${schoolName()}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function busBoardingMessage(
  student: Student,
  at: string,
  driverName?: string,
): string {
  const route = student.bus_route || "School Bus";
  return [
    ...messageHeader(`ParentEase Alert 🚌`),
    `${student.full_name} has boarded the school bus.`,
    ``,
    `📍 ${route}`,
    driverName ? `👤 Driver: ${driverName}` : null,
    `🕒 ${formatDateTime(at)}`,
    `🚌 Morning pickup · In Transit`,
    `📚 ${student.section}`,
    ``,
    `— ${schoolName()}`,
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
    ...messageHeader(`ParentEase Alert ✅`),
    `${student.full_name} has been received at the school entrance.`,
    ``,
    `👤 Received by: ${holder}`,
    `📍 School Entrance`,
    `🕒 ${formatDateTime(at)}`,
    `🏫 At School — Entrance`,
    `📚 ${student.section}`,
    ``,
    `— ${schoolName()}`,
  ].join("\n");
}

export function afternoonBusMessage(
  student: Student,
  at: string,
  driverName: string,
): string {
  return [
    ...messageHeader(`ParentEase Alert 🚌`),
    `${student.full_name} has boarded the afternoon school bus.`,
    ``,
    `👤 Driver: ${driverName}`,
    `📍 ${student.bus_route || "School Bus"}`,
    `🕒 ${formatDateTime(at)}`,
    ``,
    `— ${schoolName()}`,
  ].join("\n");
}

export function homeDropOffMessage(
  student: Student,
  at: string,
  driverName: string,
): string {
  return [
    ...messageHeader(`ParentEase Alert 🏠`),
    `${student.full_name} has been dropped off at home.`,
    ``,
    `👤 Driver: ${driverName}`,
    `🕒 ${formatDateTime(at)}`,
    ``,
    `— ${schoolName()}`,
  ].join("\n");
}

export function pickupReleaseMessage(
  student: Student,
  at: string,
  pickedUpBy: string,
): string {
  return [
    ...messageHeader(`ParentEase Alert 🚸`),
    `${student.full_name} has been released for pickup.`,
    ``,
    `👤 Picked up by: ${pickedUpBy}`,
    `📍 Main Gate`,
    `🕒 ${formatDateTime(at)}`,
    `📚 ${student.section}`,
    ``,
    `Please keep this message for your records.`,
    ``,
    `— ${schoolName()}`,
  ].join("\n");
}

export function selfDismissalMessage(student: Student, at: string): string {
  return [
    ...messageHeader(`ParentEase Alert 🚸`),
    `${student.full_name} left school at closing time on approved self-dismissal.`,
    ``,
    `📍 Main Gate`,
    `🕒 ${formatDateTime(at)}`,
    `📚 ${student.section}`,
    `✅ Parent permission: unescorted gate exit`,
    ``,
    `Please keep this message for your records.`,
    ``,
    `— ${schoolName()}`,
  ].join("\n");
}

export function exeatAlertMessage(
  student: Student,
  at: string,
  issuedBy: string,
  note?: string | null,
): string {
  return [
    ...messageHeader(`ParentEase Mid-Day Exeat Pass`),
    `${student.full_name} (${student.section}) was issued an approved early departure.`,
    ``,
    `👤 Issued by: ${issuedBy}`,
    note ? `📝 Note: ${note}` : null,
    `🕒 ${formatDateTime(at)}`,
    `📍 School gate`,
    ``,
    `Please acknowledge this early departure.`,
    ``,
    `— ${schoolName()}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function pickupPassMessage(student: Student, pass: PickupPass): string {
  return [
    ...messageHeader(`ParentEase Pickup Assistant Pass`),
    `${pass.name} (${pass.relationship}) is authorized to collect ${student.full_name} today.`,
    ``,
    `📱 Phone: ${pass.phone}`,
    `🔐 Gate PIN: ${pass.pin}`,
    `📅 Valid: ${pass.valid_on} only`,
    ``,
    `Show the QR pass at the school gate.`,
    ``,
    `— ${schoolName()}`,
  ].join("\n");
}

export function feeReminderMessage(student: Student): string {
  return [
    ...messageHeader(`ParentEase Fee Reminder`),
    `Dear ${student.parent_name},`,
    ``,
    `This is a friendly reminder from ${schoolName()}.`,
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
    ...messageHeader(`ParentEase URGENT Sick-Bay Alert 🚨`),
    `${student.full_name} (${student.section}) needs medical attention.`,
    ``,
    temperature != null ? `🌡️ Temperature: ${temperature.toFixed(1)}°C` : null,
    note ? `📝 Note: ${note}` : null,
    `🕒 ${formatDateTime(at)}`,
    ``,
    `Please call the school office immediately.`,
    ``,
    `— ${schoolName()}`,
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
    ...messageHeader(`ParentEase Care Update`),
    `${student.full_name} · ${student.section}`,
    `${action}`,
    `🕒 ${formatTime(at)}`,
    ``,
    `— ${schoolName()}`,
  ].join("\n");
}

export function parentPortalUrl(): string {
  if (typeof window === "undefined") return "/parent";
  return `${window.location.origin}/parent`;
}

export function whatsappLaunchUrl(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

function includesAny(value: string, needles: string[]): boolean {
  const haystack = value.toLowerCase();
  return needles.some((needle) => haystack.includes(needle));
}

function departureLine(student: Student, scans: ScanLog[]): string {
  const departure = [...scans]
    .reverse()
    .find((log) =>
      ["afternoon_pickup", "afternoon_bus_boarding", "home_dropoff"].includes(log.action),
    );
  if (!departure) {
    return student.custody_status.toLowerCase().includes("picked up") ||
      student.custody_status === "Dropped Home"
      ? `🚪 Gate / bus departure: ${student.last_custody_at ? formatTime(student.last_custody_at) : "recorded"} · ${student.custody_status}`
      : `🚪 Gate / bus departure: still on campus`;
  }
  return `🚪 Gate / bus departure: ${formatTime(departure.created_at)} · ${SCAN_ACTION_LABELS[departure.action]}${departure.picked_up_by ? ` · ${departure.picked_up_by}` : ""}`;
}

function logLines(logs: CareLog[], empty: string): string {
  return logs.length
    ? logs.map((log) => `• ${formatTime(log.created_at)}  ${log.action}`).join("\n")
    : empty;
}

function arrivalLine(student: Student, scans: ScanLog[]): string {
  const arrivalActions = [
    "entrance_handover",
    "bus_gate_handover",
    "walkin_checkin",
    "morning_checkin",
    "class_received",
    "morning_bus_pickup",
    "bus_boarding",
  ] as const;
  const arrival = arrivalActions
    .map((action) => scans.find((log) => log.action === action))
    .find(Boolean);
  if (!arrival) {
    return student.last_custody_at
      ? `🚌 Arrival / handover: ${formatTime(student.last_custody_at)} · ${student.custody_status}`
      : `🚌 Arrival / handover: not recorded yet`;
  }
  return `🚌 Arrival / handover: ${formatTime(arrival.created_at)} · ${SCAN_ACTION_LABELS[arrival.action]}`;
}

function napDurationLabel(logs: CareLog[]): string {
  let startedAt: string | null = null;
  let totalMs = 0;
  let naps = 0;
  for (const log of logs) {
    if (includesAny(log.action, ["nap started", "nap start"])) {
      startedAt = log.created_at;
      continue;
    }
    if (startedAt && includesAny(log.action, ["woke", "nap wake"])) {
      totalMs += Math.max(
        0,
        new Date(log.created_at).getTime() - new Date(startedAt).getTime(),
      );
      naps += 1;
      startedAt = null;
    }
  }
  if (naps === 0 && startedAt) return "Nap in progress";
  if (naps === 0) return "No nap logged";
  const minutes = Math.round(totalMs / 60_000);
  if (minutes < 1) return naps === 1 ? "< 1 min" : `< 1 min across ${naps} naps`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const duration =
    hours > 0 ? `${hours} hr${hours === 1 ? "" : "s"} ${rest} min` : `${rest} min`;
  return naps === 1 ? duration : `${duration} across ${naps} naps`;
}

function crecheDigestMessage(
  student: Student,
  careLogs: CareLog[],
  scans: ScanLog[],
): string {
  const feeding = careLogs.filter((log) => log.category === "feeding");
  const hygiene = careLogs.filter((log) =>
    includesAny(log.action, ["diaper", "potty", "cream", "hygiene"]),
  );
  const wet = hygiene.filter((log) => includesAny(log.action, ["wet"])).length;
  const soiled = hygiene.filter((log) => includesAny(log.action, ["soiled"])).length;
  const potty = hygiene.filter((log) => includesAny(log.action, ["potty"])).length;
  const mood = careLogs.filter(
    (log) => log.category === "mood_learning" || log.category === "health",
  );

  return [
    ...messageHeader(`ParentEase Daily Care Digest 🌙`),
    `👶 ${student.full_name} · ${student.section}`,
    `Dear ${student.parent_name},`,
    ``,
    arrivalLine(student, scans),
    `📍 Currently: ${student.custody_status}`,
    ``,
    `🍼 Feeding`,
    logLines(feeding, "• No feeding logged yet"),
    ``,
    `😴 Nap`,
    `Duration: ${napDurationLabel(careLogs)}`,
    ``,
    `🧷 Diaper / potty`,
    `Wet diaper: ${wet} · Soiled diaper: ${soiled} · Potty: ${potty}`,
    ``,
    `😊 Mood / health`,
    logLines(mood, "• Settled through the day"),
    ``,
    `🔗 View live timeline & generate Pickup QR`,
    parentPortalUrl(),
    ``,
    `Thank you for trusting ${schoolName()}.`,
    `ParentEase`,
  ].join("\n");
}

function schoolDayDigestMessage(
  student: Student,
  careLogs: CareLog[],
  scans: ScanLog[],
): string {
  const band = classBand(student.section);
  const attendance = careLogs.filter(
    (log) =>
      log.category === "attendance" ||
      includesAny(log.action, ["present in class", "late to class"]),
  );
  const homeworkNotes = careLogs.filter((log) =>
    includesAny(log.action, ["homework note", "today's homework"]),
  );
  const academics = careLogs.filter(
    (log) =>
      !homeworkNotes.includes(log) &&
      (log.category === "academics" ||
        includesAny(log.action, [
          "classwork",
          "homework",
          "assignment",
          "participation",
          "assessment",
          "test today",
        ])),
  );
  const conduct = careLogs.filter(
    (log) =>
      log.category === "conduct" ||
      includesAny(log.action, ["conduct", "merit", "disciplinary", "participation"]),
  );
  const welfare = careLogs.filter(
    (log) =>
      log.category === "welfare" ||
      log.category === "health" ||
      log.category === "exeat" ||
      includesAny(log.action, ["lunch", "sick-bay", "clinic", "exeat"]),
  );

  return [
    ...messageHeader(
      band === "secondary"
        ? `ParentEase Daily Secondary Digest 🌙`
        : `ParentEase Daily Primary Digest 🌙`,
    ),
    `📚 ${student.full_name} · ${student.section}`,
    `Dear ${student.parent_name},`,
    ``,
    arrivalLine(student, scans),
    departureLine(student, scans),
    `📍 Currently: ${student.custody_status}`,
    ``,
    `✅ Attendance`,
    logLines(attendance, "• Attendance follows today’s gate and class scans"),
    ``,
    band === "secondary" ? `📝 Assignments / academics` : `📚 Homework / classwork`,
    logLines(academics, "• No homework or assignment notes logged yet"),
    homeworkNotes.length
      ? `\n📝 Today's Homework Note\n${logLines(homeworkNotes, "")}`
      : null,
    ``,
    `😊 Conduct`,
    logLines(conduct, "• No conduct notes today"),
    ``,
    `🏥 Welfare`,
    logLines(welfare, "• No lunch, sick-bay, or exeat notes today"),
    ``,
    `🔗 View live timeline & generate Pickup QR`,
    parentPortalUrl(),
    ``,
    `Thank you for trusting ${schoolName()}.`,
    `ParentEase`,
  ]
    .filter((line) => line != null)
    .join("\n");
}

export function endOfDayDigestMessage(
  student: Student,
  logs: CareLog[],
  scans: ScanLog[] = [],
): string {
  const careLogs = logs
    .filter((log) => log.category !== "digest")
    .slice()
    .sort((a, b) => a.created_at.localeCompare(b.created_at));

  if (classBand(student.section) === "creche") {
    return crecheDigestMessage(student, careLogs, scans);
  }
  return schoolDayDigestMessage(student, careLogs, scans);
}

export function parentLoginOtpMessage(otp: string): string {
  return [
    ...messageHeader(`ParentEase Parent Login`),
    `Your one-time login code is ${otp}.`,
    `This code expires after you sign in.`,
    ``,
    `— ${schoolName()}`,
  ].join("\n");
}

export function scanMessage(
  student: Student,
  log: Pick<ScanLog, "action" | "created_at" | "picked_up_by">,
): string {
  if (log.action === "morning_checkin" || log.action === "walkin_checkin") {
    return morningCheckInMessage(student, log.created_at, log.picked_up_by || undefined);
  }
  if (log.action === "bus_boarding" || log.action === "morning_bus_pickup") {
    return busBoardingMessage(student, log.created_at, log.picked_up_by || undefined);
  }
  if (log.action === "bus_gate_handover" || log.action === "entrance_handover") {
    return gateHandoverMessage(
      student,
      log.created_at,
      log.picked_up_by || "School Entrance Staff",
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
