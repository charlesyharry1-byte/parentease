import type { AppRole, CareCategory, ScanAction, StaffRole } from "./types";

export const SCHOOL_NAME =
  process.env.NEXT_PUBLIC_SCHOOL_NAME || "ParentEase Academy, Lekki";

export const SESSION_KEY = "parentease.session";
export const PARENT_OTP_KEY = "parentease.parentOtp";

export const ROLE_HOME: Record<AppRole, string> = {
  admin: "/admin",
  gate: "/security",
  driver: "/driver",
  teacher: "/teacher",
  parent: "/parent",
};

export const ROLE_LABELS: Record<AppRole, string> = {
  admin: "School Admin",
  gate: "Gate Security",
  driver: "Bus Driver",
  teacher: "Crèche Teacher",
  parent: "Parent",
};

export const STAFF_ROLES: { role: StaffRole; label: string }[] = [
  { role: "admin", label: "School Admin / Proprietor" },
  { role: "gate", label: "Gate Security" },
  { role: "driver", label: "School Bus Driver" },
  { role: "teacher", label: "Crèche & Class Teacher" },
];

export const DEMO_STAFF = [
  {
    role: "admin" as const,
    label: "Admin",
    email: "admin@parentease.ng",
    pin: "1111",
    name: "School Proprietor",
  },
  {
    role: "gate" as const,
    label: "Gate",
    email: "gate@parentease.ng",
    pin: "2222",
    name: "Gate Security",
  },
  {
    role: "driver" as const,
    label: "Driver",
    email: "driver@parentease.ng",
    pin: "3333",
    name: "School Bus Driver",
  },
  {
    role: "teacher" as const,
    label: "Crèche",
    email: "creche@parentease.ng",
    pin: "4444",
    name: "Creche Teacher",
  },
];

export const CUSTODY = {
  home: "At Home",
  busMorning: "In Transit (School Bus)",
  gateHandover: "At School (Gate Handover)",
  checkedIn: "At School (Checked In)",
  inClass: "In Class / Crèche",
  busAfternoon: "In Transit (Afternoon Bus)",
  droppedHome: "Dropped Home",
} as const;

export function pickedUpStatus(name: string): string {
  return `Picked Up by ${name}`;
}

export const SCAN_ACTION_LABELS: Record<ScanAction, string> = {
  morning_checkin: "Morning Gate Check-In",
  bus_boarding: "School Bus Boarding",
  afternoon_pickup: "Afternoon Pickup Release",
  morning_bus_pickup: "Morning Bus Pickup",
  bus_gate_handover: "Bus to Gate Handover",
  walkin_checkin: "Walk-In Gate Check-In",
  class_received: "Received in Class / Crèche",
  afternoon_bus_boarding: "Afternoon Bus Boarding",
  home_dropoff: "Home Drop-Off Handover",
};

export const CARE_PRESETS: Record<
  CareCategory,
  { label: string; action: string }[]
> = {
  feeding: [
    { label: "Breakfast", action: "Breakfast eaten" },
    { label: "Lunch", action: "Lunch eaten" },
    { label: "Water Intake", action: "Water intake logged" },
    { label: "Low Appetite", action: "Low appetite" },
  ],
  nap_hygiene: [
    { label: "Wet Diaper", action: "Wet diaper changed" },
    { label: "Soiled Diaper", action: "Soiled diaper changed" },
    { label: "Potty Check", action: "Potty check" },
    { label: "Cream Applied", action: "Barrier cream applied" },
  ],
  mood_learning: [
    { label: "Happy / Playful", action: "Happy and playful" },
    { label: "Fussy", action: "Fussy / unsettled" },
    { label: "Needs Extra Rest", action: "Needs extra rest" },
  ],
  health: [],
  digest: [],
};
