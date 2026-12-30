import { SCAN_ACTION_LABELS } from "@/lib/constants";
import { firstName, formatTime } from "@/lib/format";
import { careTimelineTitle } from "@/lib/parent-timeline";
import type { CareLog, ScanLog, Student } from "@/lib/types";

export const LAST_SEEN_ALERT_KEY = "parentease_last_seen_alert";
export const PUSH_ENABLED_KEY = "parentease_push_enabled";

export const ALERT_CHANNEL_PREFERENCES = ["in_app_only", "in_app_and_sms"] as const;
export type AlertChannelPreference = (typeof ALERT_CHANNEL_PREFERENCES)[number];
export const DEFAULT_ALERT_CHANNEL_PREFERENCE: AlertChannelPreference = "in_app_and_sms";

export type ParentNotificationTone =
  | "bus"
  | "gate"
  | "pickup"
  | "sweep"
  | "meal"
  | "nap"
  | "health"
  | "digest"
  | "care";

export type ParentNotification = {
  id: string;
  source: "scan" | "care";
  student_id: string;
  student_name: string;
  title: string;
  detail: string;
  staff_name: string;
  created_at: string;
  tone: ParentNotificationTone;
  icon: string;
  banner: string;
  log_id: string;
  parent_acknowledged: boolean;
  acknowledged_at: string | null;
  alert_status: string | null;
};

export function normalizeAlertChannelPreference(
  value: unknown,
): AlertChannelPreference {
  return value === "in_app_only" ? "in_app_only" : DEFAULT_ALERT_CHANNEL_PREFERENCE;
}

export function wantsSmsBackup(preference: unknown): boolean {
  return normalizeAlertChannelPreference(preference) === "in_app_and_sms";
}

function staffLabel(value: string | null | undefined, fallback: string): string {
  const text = String(value ?? "").trim();
  return text || fallback;
}

function scanTone(action: ScanLog["action"]): ParentNotificationTone {
  if (
    action === "bus_boarding" ||
    action === "morning_bus_pickup" ||
    action === "afternoon_bus_boarding" ||
    action === "home_dropoff"
  ) {
    return "bus";
  }
  if (action === "afternoon_pickup") return "pickup";
  return "gate";
}

function scanIcon(tone: ParentNotificationTone): string {
  if (tone === "bus") return "🚌";
  if (tone === "pickup") return "🪪";
  return "🏫";
}

function careTone(log: CareLog): ParentNotificationTone {
  const haystack = `${log.action} ${log.note ?? ""} ${log.status}`.toLowerCase();
  if (haystack.includes("bus sweep")) return "sweep";
  if (log.category === "digest") return "digest";
  if (log.urgent || log.category === "health" || haystack.includes("sick")) return "health";
  if (log.category === "feeding" || log.category === "welfare" || haystack.includes("meal") || haystack.includes("lunch")) {
    return "meal";
  }
  if (haystack.includes("diaper") || haystack.includes("potty") || haystack.includes("hygiene")) {
    return "care";
  }
  if (log.category === "nap_hygiene" || haystack.includes("nap") || haystack.includes("woke")) {
    return "nap";
  }
  return "care";
}

function careIcon(tone: ParentNotificationTone): string {
  if (tone === "sweep") return "🚌";
  if (tone === "digest") return "🌙";
  if (tone === "health") return "🏥";
  if (tone === "meal") return "🍼";
  if (tone === "nap") return "😴";
  return "📘";
}

export function scanNotificationCopy(
  log: ScanLog,
  student: Pick<Student, "full_name" | "bus_route">,
): { title: string; detail: string; staff_name: string; banner: string; tone: ParentNotificationTone; icon: string } {
  const name = firstName(student.full_name);
  const staff = staffLabel(log.picked_up_by, "school staff");
  const route = student.bus_route?.trim() || "the school bus";
  const tone = scanTone(log.action);
  const time = formatTime(log.created_at);
  let title = SCAN_ACTION_LABELS[log.action];
  let banner = `${scanIcon(tone)} ${name} · ${title} — ${time}`;

  switch (log.action) {
    case "morning_bus_pickup":
    case "bus_boarding":
      title = "Bus Boarding";
      banner = `🚌 ${name} just boarded ${route} with ${staff} — ${time}`;
      break;
    case "afternoon_bus_boarding":
      title = "Afternoon Bus Boarding";
      banner = `🚌 ${name} just boarded ${route} with ${staff} — ${time}`;
      break;
    case "home_dropoff":
      title = "Home Drop-Off";
      banner = `🚌 ${name} was signed off the bus by ${staff} — ${time}`;
      break;
    case "morning_checkin":
    case "walkin_checkin":
    case "entrance_handover":
    case "bus_gate_handover":
      title = "Gate Check-In";
      banner = `🏫 ${name} just checked in at the gate with ${staff} — ${time}`;
      break;
    case "class_received":
      title = "Class Check-In";
      banner = `🏫 ${name} is now in class with ${staff} — ${time}`;
      break;
    case "afternoon_pickup":
      title = "Pickup Release";
      banner = `🪪 ${name} was released to ${staff} — ${time}`;
      break;
    default:
      break;
  }

  return {
    title,
    detail: banner.replace(` — ${time}`, ""),
    staff_name: staff,
    banner,
    tone,
    icon: scanIcon(tone),
  };
}

export function careNotificationCopy(
  log: CareLog,
  student: Pick<Student, "full_name">,
): { title: string; detail: string; staff_name: string; banner: string; tone: ParentNotificationTone; icon: string } {
  const name = firstName(student.full_name);
  const staff = staffLabel(log.logged_by, "Class Teacher");
  const tone = careTone(log);
  const time = formatTime(log.created_at);
  const title = tone === "sweep" ? "8:30 AM Sweep" : careTimelineTitle(log);
  const detail = log.action || log.status;
  let banner = `${careIcon(tone)} ${name}: ${detail} — ${time}`;

  if (tone === "sweep") {
    banner = `🚌 8:30 AM Sweep · ${name} is still marked on the morning bus — ${time}`;
  } else if (tone === "digest") {
    banner = `🌙 ${name}'s 3:00 PM daily digest is ready — ${time}`;
  } else if (tone === "health") {
    banner = `🏥 ${name} sick-bay update from ${staff} — ${time}`;
  } else if (tone === "meal") {
    banner = `🍼 ${name} meal update from ${staff} — ${time}`;
  } else if (tone === "nap") {
    banner = `😴 ${name} nap update from ${staff} — ${time}`;
  }

  return {
    title,
    detail,
    staff_name: staff,
    banner,
    tone,
    icon: careIcon(tone),
  };
}

export function notificationFromScan(
  log: ScanLog,
  student: Pick<Student, "id" | "full_name" | "bus_route">,
): ParentNotification {
  const copy = scanNotificationCopy(log, student);
  return {
    id: `scan-${log.id}`,
    source: "scan",
    student_id: student.id,
    student_name: student.full_name,
    created_at: log.created_at,
    log_id: log.id,
    parent_acknowledged: Boolean(log.parent_acknowledged),
    acknowledged_at: log.acknowledged_at ?? null,
    alert_status: log.alert_status ?? null,
    ...copy,
  };
}

export function notificationFromCare(
  log: CareLog,
  student: Pick<Student, "id" | "full_name">,
): ParentNotification {
  const copy = careNotificationCopy(log, student);
  return {
    id: `care-${log.id}`,
    source: "care",
    student_id: student.id,
    student_name: student.full_name,
    created_at: log.created_at,
    log_id: log.id,
    parent_acknowledged: Boolean(log.parent_acknowledged),
    acknowledged_at: log.acknowledged_at ?? null,
    alert_status: log.alert_status ?? null,
    ...copy,
  };
}

export function isUnreadNotification(
  createdAt: string,
  lastSeen: string | null,
): boolean {
  if (!lastSeen) return true;
  return createdAt > lastSeen;
}

export function newestTimestamp(notifications: ParentNotification[]): string | null {
  return notifications.reduce<string | null>((latest, item) => {
    if (!latest || item.created_at > latest) return item.created_at;
    return latest;
  }, null);
}
