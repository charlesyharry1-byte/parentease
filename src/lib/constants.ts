import { DEFAULT_SCHOOL_NAME } from "./school-profile";
import type { AppRole, CareCategory, ScanAction, StaffRole } from "./types";

const envSchoolName = String(process.env.NEXT_PUBLIC_SCHOOL_NAME ?? "").trim();
const legacyEnvSchoolName = ["parentease partner school", "school portal"].includes(
  envSchoolName.toLowerCase(),
);

export const SCHOOL_NAME =
  envSchoolName && !legacyEnvSchoolName ? envSchoolName : DEFAULT_SCHOOL_NAME;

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
  teacher: "Class Teacher",
  parent: "Parent",
};

export const STAFF_ROLES: { role: StaffRole; label: string }[] = [
  { role: "admin", label: "School Admin / Proprietor" },
  { role: "gate", label: "Gate Security" },
  { role: "driver", label: "School Bus Driver" },
  { role: "teacher", label: "Class Teacher" },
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
    label: "Gate Security",
    email: "gate@parentease.ng",
    pin: "2222",
    name: "Gate Security",
  },
  {
    role: "driver" as const,
    label: "Bus Driver",
    email: "driver@parentease.ng",
    pin: "3333",
    name: "School Bus Driver",
  },
  {
    role: "teacher" as const,
    label: "Teacher/Crèche",
    email: "creche@parentease.ng",
    pin: "4444",
    name: "Class Teacher",
  },
];

export const CUSTODY = {
  home: "At Home",
  busMorning: "In Transit (School Bus)",
  gateHandover: "At School (Gate Handover)",
  checkedIn: "At School (Checked In)",
  entrance: "At School — Entrance",
  inClass: "In Class / Crèche",
  busAfternoon: "In Transit (Afternoon Bus)",
  droppedHome: "Dropped Home",
} as const;

export function staffCustodyHolder(name: string, role: AppRole): string {
  return `${name} · ${ROLE_LABELS[role]}`;
}

export function pickedUpStatus(name: string): string {
  return `Picked Up by ${name}`;
}

export const SCAN_ACTION_LABELS: Record<ScanAction, string> = {
  morning_checkin: "Morning Gate Check-In",
  bus_boarding: "School Bus Boarding",
  afternoon_pickup: "Afternoon Pickup Release",
  morning_bus_pickup: "Morning Bus Pickup",
  bus_gate_handover: "Bus-to-School Entrance Handover",
  walkin_checkin: "Morning Gate Check-In",
  entrance_handover: "Bus-to-School Entrance Handover",
  class_received: "Checked into Class / Crèche",
  afternoon_bus_boarding: "Afternoon Bus Boarding",
  home_dropoff: "Home Drop-Off Sign-Out",
};

export type CarePreset = {
  emoji: string;
  label: string;
  action: string;
  category: CareCategory;
};

export const CARE_EMOJI_PRESETS: Record<
  "feeding" | "sleep" | "hygiene" | "mood",
  CarePreset[]
> = {
  feeding: [
    { emoji: "🍼", label: "Milk/Bottle", action: "🍼 Milk/Bottle", category: "feeding" },
    { emoji: "🍲", label: "Full Meal", action: "🍲 Full Meal", category: "feeding" },
    { emoji: "🥄", label: "Half Meal", action: "🥄 Half Meal", category: "feeding" },
    { emoji: "🚫", label: "Low Appetite", action: "🚫 Low Appetite", category: "feeding" },
  ],
  sleep: [
    { emoji: "😴", label: "Nap Started", action: "😴 Nap Started", category: "nap_hygiene" },
    { emoji: "☀️", label: "Woke Up", action: "☀️ Woke Up", category: "nap_hygiene" },
  ],
  hygiene: [
    { emoji: "🧷", label: "Wet Diaper", action: "🧷 Wet Diaper", category: "nap_hygiene" },
    { emoji: "💩", label: "Soiled Diaper", action: "💩 Soiled Diaper", category: "nap_hygiene" },
    { emoji: "🚽", label: "Potty Success", action: "🚽 Potty Success", category: "nap_hygiene" },
  ],
  mood: [
    { emoji: "😊", label: "Happy & Playful", action: "😊 Happy & Playful", category: "mood_learning" },
    { emoji: "😢", label: "Fussy", action: "😢 Fussy", category: "mood_learning" },
    { emoji: "🌡️", label: "Temp Check", action: "🌡️ Temp Check", category: "health" },
  ],
};

export const BATCH_CARE_ACTIONS: {
  id: string;
  label: string;
  action: string;
  category: CareCategory;
}[] = [
  { id: "lunch", label: "All Ate Lunch", action: "🍲 Full Meal · Lunch", category: "feeding" },
  { id: "nap", label: "All Started Nap", action: "😴 Nap Started", category: "nap_hygiene" },
  { id: "wake", label: "All Woke Up", action: "☀️ Woke Up", category: "nap_hygiene" },
];

export const PRIMARY_ACADEMIC_PRESETS: CarePreset[] = [
  { emoji: "📚", label: "Classwork Completed", action: "📚 Classwork Completed", category: "academics" },
  { emoji: "📝", label: "Homework Assigned", action: "📝 Homework Assigned", category: "academics" },
  { emoji: "⚠️", label: "Missed Homework", action: "⚠️ Missed Homework", category: "academics" },
  { emoji: "⭐", label: "Great Participation", action: "⭐ Great Participation", category: "academics" },
];

export const PRIMARY_ATTENDANCE_PRESETS: CarePreset[] = [
  { emoji: "✅", label: "Present in Class", action: "✅ Present in Class", category: "attendance" },
  { emoji: "⏰", label: "Late to Class", action: "⏰ Late to Class", category: "attendance" },
];

export const PRIMARY_WELLNESS_PRESETS: CarePreset[] = [
  { emoji: "🍱", label: "Ate Lunch", action: "🍱 Ate Lunch", category: "welfare" },
  { emoji: "🏥", label: "Visited Sick-Bay", action: "🏥 Visited Sick-Bay", category: "health" },
  { emoji: "😊", label: "Good Conduct", action: "😊 Good Conduct", category: "conduct" },
];

export const SECONDARY_ATTENDANCE_PRESETS: CarePreset[] = [
  { emoji: "✅", label: "Present in Class", action: "✅ Present in Class", category: "attendance" },
  { emoji: "⏰", label: "Late to Class", action: "⏰ Late to Class", category: "attendance" },
  { emoji: "📝", label: "Assignment Submitted", action: "📝 Assignment Submitted", category: "academics" },
  { emoji: "❌", label: "Missing Assignment", action: "❌ Missing Assignment", category: "academics" },
  { emoji: "📊", label: "Continuous Assessment / Test Today", action: "📊 Continuous Assessment / Test Today", category: "academics" },
];

export const SECONDARY_CONDUCT_PRESETS: CarePreset[] = [
  { emoji: "🏆", label: "Merit / Good Conduct", action: "🏆 Merit / Good Conduct", category: "conduct" },
  { emoji: "⚠️", label: "Disciplinary Note", action: "⚠️ Disciplinary Note", category: "conduct" },
  { emoji: "🏥", label: "Sick-Bay / Clinic Visit", action: "🏥 Sick-Bay / Clinic Visit", category: "health" },
];

export const PRIMARY_BATCH_ACTIONS: typeof BATCH_CARE_ACTIONS = [
  { id: "classwork", label: "All Completed Classwork", action: "📚 Classwork Completed", category: "academics" },
  { id: "lunch", label: "All Ate Lunch", action: "🍱 Ate Lunch", category: "welfare" },
];

export const SECONDARY_BATCH_ACTIONS: typeof BATCH_CARE_ACTIONS = [
  { id: "present", label: "All Present in Class", action: "✅ Present in Class", category: "attendance" },
];
