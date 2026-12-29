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

export function isAtEntrance(status: string): boolean {
  const value = status.toLowerCase();
  return (
    status === CUSTODY.entrance ||
    status === CUSTODY.gateHandover ||
    status === CUSTODY.checkedIn ||
    value.includes("entrance") ||
    value.includes("gate handover") ||
    value.includes("checked in")
  );
}

export function isInClass(status: string): boolean {
  const value = status.toLowerCase();
  return (
    status === CUSTODY.inClass ||
    value.includes("class") ||
    value.includes("crèche") ||
    value.includes("creche")
  );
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
      [
        "entrance_handover",
        "bus_gate_handover",
        "walkin_checkin",
        "class_received",
        "morning_checkin",
      ].includes(log.action),
    );

  if (isInClass(status)) {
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
  if (isAtEntrance(status) || status === CUSTODY.inClass) {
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

export function isOnMorningBus(status: string): boolean {
  return status === CUSTODY.busMorning;
}

export function isOnAfternoonBus(status: string): boolean {
  return status === CUSTODY.busAfternoon;
}

export function isSignedOffBus(status: string): boolean {
  return (
    isAtEntrance(status) ||
    isInClass(status) ||
    status === CUSTODY.droppedHome ||
    status.startsWith("Picked Up by ")
  );
}

export function canReceiveAtEntrance(student: Student): boolean {
  const status = student.custody_status || CUSTODY.home;
  if (isAtEntrance(status) || isInClass(status) || isOnAfternoonBus(status)) {
    return false;
  }
  return (
    status === CUSTODY.home ||
    status === CUSTODY.busMorning ||
    status === CUSTODY.droppedHome ||
    status.startsWith("Picked Up by ")
  );
}

export function entranceReceivePlan(student: Student): {
  action: "entrance_handover" | "morning_checkin";
  fromBus: boolean;
} | null {
  if (!canReceiveAtEntrance(student)) return null;
  if (student.custody_status === CUSTODY.busMorning) {
    return { action: "entrance_handover", fromBus: true };
  }
  return { action: "morning_checkin", fromBus: false };
}

export function custodyChainTitle(log: ScanLog, student?: Student | null): string {
  const holder = log.picked_up_by || "School staff";
  const route = student?.bus_route || "School Bus";
  const place = student && classBand(student.section) === "creche" ? "Crèche" : "Class";
  switch (log.action) {
    case "morning_bus_pickup":
    case "bus_boarding":
      return `Boarded ${route} (${holder})`;
    case "entrance_handover":
    case "bus_gate_handover":
      return `Received at School Entrance (${holder})`;
    case "morning_checkin":
    case "walkin_checkin":
      return `Received at School Entrance (${holder})`;
    case "class_received":
      return `Checked into ${place} (${holder})`;
    case "afternoon_bus_boarding":
      return `Boarded afternoon ${route} (${holder})`;
    case "home_dropoff":
      return `Dropped home (${holder})`;
    case "afternoon_pickup":
      return `Picked up by ${holder}`;
    default:
      return holder;
  }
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
    case "entrance_handover":
    case "bus_gate_handover":
    case "walkin_checkin":
    case "morning_checkin":
      return {
        status: CUSTODY.entrance,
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
