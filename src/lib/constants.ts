import type { CareCategory, ScanAction } from "./types";

export const SCHOOL_NAME =
  process.env.NEXT_PUBLIC_SCHOOL_NAME || "ParentEase Academy, Lekki";

export const SCAN_ACTION_LABELS: Record<ScanAction, string> = {
  morning_checkin: "Morning Gate Check-In",
  bus_boarding: "School Bus Boarding",
  afternoon_pickup: "Afternoon Pickup Release",
};

export const CARE_PRESETS: Record<
  CareCategory,
  { label: string; action: string }[]
> = {
  feeding: [
    { label: "Ate Full Meal", action: "Ate Full Meal" },
    { label: "Ate Half Meal", action: "Ate Half Meal" },
    { label: "Drank Milk/Water", action: "Drank Milk/Water" },
    { label: "Low Appetite", action: "Low Appetite" },
  ],
  nap_hygiene: [
    { label: "Started Nap", action: "Started Nap" },
    { label: "Woke Up from Nap", action: "Woke Up from Nap" },
    { label: "Diaper Changed", action: "Diaper Changed" },
    { label: "Potty Check", action: "Potty Check" },
  ],
  mood_learning: [
    { label: "Happy & Active", action: "Happy & Active" },
    { label: "Completed Classwork", action: "Completed Classwork" },
    { label: "Needs Extra Rest", action: "Needs Extra Rest" },
  ],
  health: [],
};
