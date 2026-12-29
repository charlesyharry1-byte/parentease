import { classBand } from "./class-level";
import { CUSTODY, pickedUpStatus } from "./constants";
import { formatTime } from "./format";
import type { ScanLog, Student } from "./types";

export function custodyTone(status: string): "teal" | "coral" | "plum" | "amber" {
  const value = status.toLowerCase();
  if (value.includes("picked up") || value.includes("dropped home")) return "plum";
  if (value.includes("transit") || value.includes("bus")) return "coral";
  if (value.includes("class") || value.includes("crèche") || value.includes("creche")) {
    return "teal";
  }
  if (value.includes("school") || value.includes("gate") || value.includes("checked")) {
    return "teal";
  }
  return "amber";
}

export function custodyBanner(student: Student, scans: ScanLog[]): string {
  const status = student.custody_status || CUSTODY.home;
  const holder = student.last_custody_holder;
  const at = student.last_custody_at
    ? formatTime(student.last_custody_at)
    : scans[0]
      ? formatTime(scans[scans.length - 1]?.created_at || scans[0].created_at)
      : null;
  const latestHandover = [...scans]
    .reverse()
    .find((log) =>
      ["bus_gate_handover", "walkin_checkin", "class_received", "morning_checkin"].includes(
        log.action,
      ),
    );

  if (status === CUSTODY.inClass || status.toLowerCase().includes("class")) {
    const from = latestHandover?.picked_up_by || holder || "school staff";
    const time = latestHandover ? formatTime(latestHandover.created_at) : at;
    const place = classBand(student.section) === "creche" ? "Crèche" : "class";
    return `✅ Safe in ${place} — Handed over from ${from}${time ? ` at ${time}` : ""}`;
  }
  if (status.startsWith("Picked Up by ")) {
    return `✅ ${status}${at ? ` at ${at}` : ""}`;
  }
  if (status === CUSTODY.busMorning || status === CUSTODY.busAfternoon) {
    return `🚌 ${status}${holder ? ` · ${holder}` : ""}${at ? ` at ${at}` : ""}`;
  }
  if (
    status === CUSTODY.gateHandover ||
    status === CUSTODY.checkedIn ||
    status === CUSTODY.inClass
  ) {
    return `✅ Safe at school — ${status}${holder ? ` · ${holder}` : ""}${at ? ` at ${at}` : ""}`;
  }
  if (status === CUSTODY.droppedHome) {
    return `✅ Dropped home${holder ? ` by ${holder}` : ""}${at ? ` at ${at}` : ""}`;
  }
  return `${status}${holder ? ` · ${holder}` : ""}${at ? ` · ${at}` : ""}`;
}

export function isPickedUp(status: string): boolean {
  return status.startsWith("Picked Up by ") || status === CUSTODY.droppedHome;
}

export function isOnSchoolBus(status: string): boolean {
  return status === CUSTODY.busMorning || status === CUSTODY.busAfternoon;
}

export function isSignedOffBus(status: string): boolean {
  return status === CUSTODY.gateHandover || status === CUSTODY.droppedHome;
}

export function deriveCustodyFromScans(scans: ScanLog[]): {
  status: string;
  holder: string | null;
  at: string | null;
} {
  const latest = [...scans].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  if (!latest) {
    return { status: CUSTODY.home, holder: null, at: null };
  }
  switch (latest.action) {
    case "morning_bus_pickup":
    case "bus_boarding":
      return {
        status: CUSTODY.busMorning,
        holder: latest.picked_up_by,
        at: latest.created_at,
      };
    case "bus_gate_handover":
      return {
        status: CUSTODY.gateHandover,
        holder: latest.picked_up_by,
        at: latest.created_at,
      };
    case "walkin_checkin":
    case "morning_checkin":
      return {
        status: CUSTODY.checkedIn,
        holder: latest.picked_up_by,
        at: latest.created_at,
      };
    case "class_received":
      return {
        status: CUSTODY.inClass,
        holder: latest.picked_up_by,
        at: latest.created_at,
      };
    case "afternoon_bus_boarding":
      return {
        status: CUSTODY.busAfternoon,
        holder: latest.picked_up_by,
        at: latest.created_at,
      };
    case "home_dropoff":
      return {
        status: CUSTODY.droppedHome,
        holder: latest.picked_up_by,
        at: latest.created_at,
      };
    case "afternoon_pickup":
      return {
        status: pickedUpStatus(latest.picked_up_by || "authorized adult"),
        holder: latest.picked_up_by,
        at: latest.created_at,
      };
    default:
      return { status: CUSTODY.home, holder: latest.picked_up_by, at: latest.created_at };
  }
}
