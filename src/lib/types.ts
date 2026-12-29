export const SECTIONS = [
  "Crèche",
  "Nursery 1-2",
  "Lower Primary 1-3",
  "Upper Primary",
  "Secondary",
] as const;

export type Section = (typeof SECTIONS)[number];

export const CARE_SECTIONS: Section[] = [
  "Crèche",
  "Nursery 1-2",
  "Lower Primary 1-3",
];

export type PickupPerson = {
  name: string;
  phone: string;
  relationship?: string;
};

export type Student = {
  id: string;
  qr_code: string;
  full_name: string;
  section: Section;
  bus_route: string | null;
  parent_name: string;
  parent_whatsapp: string;
  term_fee: number;
  fee_balance: number;
  authorized_pickups: PickupPerson[];
  pickup_otp: string | null;
  created_at: string;
};

export type ScanAction =
  | "morning_checkin"
  | "bus_boarding"
  | "afternoon_pickup";

export type PickupMethod = "authorized_person" | "otp";

export type ScanLog = {
  id: string;
  student_id: string;
  student_name?: string | null;
  action: ScanAction;
  picked_up_by: string | null;
  alert_status: string | null;
  created_at: string;
};

export type CareCategory =
  | "feeding"
  | "nap_hygiene"
  | "mood_learning"
  | "health";

export type CareLog = {
  id: string;
  student_id: string;
  student_name?: string | null;
  category: CareCategory;
  action: string;
  note: string | null;
  status: string;
  logged_by: string | null;
  urgent: boolean;
  created_at: string;
};

export type NewStudentInput = {
  full_name: string;
  section: Section;
  bus_route?: string;
  parent_name: string;
  parent_whatsapp: string;
  term_fee: number;
  fee_balance: number;
  authorized_pickups: PickupPerson[];
};

export type WhatsAppPreviewPayload = {
  toName: string;
  toPhone: string;
  message: string;
  title?: string;
};

export type ToastTone = "success" | "error" | "info";

export type ToastMessage = {
  id: string;
  message: string;
  tone: ToastTone;
};
