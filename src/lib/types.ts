export const SECTIONS = [
  "Crèche",
  "Nursery 1-2",
  "Lower Primary 1-3",
  "Upper Primary",
  "Secondary",
] as const;

export type KnownSection = (typeof SECTIONS)[number];
export type Section = KnownSection | (string & {});

export const CARE_SECTIONS: Section[] = [
  "Crèche",
  "Nursery 1-2",
];

export const CLASS_BANDS = ["creche", "primary", "secondary"] as const;
export type ClassBand = (typeof CLASS_BANDS)[number];

export type StaffRole = "admin" | "gate" | "driver" | "teacher";
export type AppRole = StaffRole | "parent";

export type PickupPerson = {
  name: string;
  phone: string;
  relationship?: string;
};

export type PickupPass = {
  name: string;
  phone: string;
  relationship: string;
  pin: string;
  token: string;
  valid_on: string;
  created_at: string;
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
  uses_school_bus: boolean;
  subscription_tier: string;
  subscription_fee: number;
  subscription_paid: boolean;
  authorized_pickups: PickupPerson[];
  pickup_otp: string | null;
  custody_status: string;
  last_custody_holder: string | null;
  last_custody_at: string | null;
  active_pickup_pass: PickupPass | null;
  can_self_dismiss: boolean;
  alert_channel_preference: "in_app_only" | "in_app_and_sms";
  created_at: string;
};

export type ScanAction =
  | "morning_checkin"
  | "bus_boarding"
  | "afternoon_pickup"
  | "morning_bus_pickup"
  | "bus_gate_handover"
  | "walkin_checkin"
  | "entrance_handover"
  | "class_received"
  | "afternoon_bus_boarding"
  | "home_dropoff";

export type PickupMethod = "authorized_person" | "otp" | "pickup_pass";

export type ScanLog = {
  id: string;
  student_id: string;
  student_name?: string | null;
  action: ScanAction;
  picked_up_by: string | null;
  alert_status: string | null;
  parent_acknowledged: boolean;
  acknowledged_at: string | null;
  created_at: string;
};

export type CareCategory =
  | "feeding"
  | "nap_hygiene"
  | "mood_learning"
  | "health"
  | "academics"
  | "attendance"
  | "conduct"
  | "welfare"
  | "exeat"
  | "digest";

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
  alert_status: string | null;
  parent_acknowledged: boolean;
  acknowledged_at: string | null;
  created_at: string;
};

export type BusTrip = {
  id: string;
  route_name: string | null;
  driver_name: string | null;
  is_active: boolean;
  latitude: number | null;
  longitude: number | null;
  speed_kmh: number | null;
  last_updated: string | null;
};

export type StaffAccount = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  pin: string;
  role: StaffRole;
  bus_route: string | null;
  created_at: string;
};

export type NewStudentInput = {
  full_name: string;
  section: Section;
  bus_route?: string;
  parent_name: string;
  parent_whatsapp: string;
  uses_school_bus?: boolean;
  authorized_pickups: PickupPerson[];
};

export type BulkStudentInput = {
  full_name: string;
  class_section: string;
  bus_route?: string;
  parent_name: string;
  parent_whatsapp: string;
  uses_school_bus?: boolean;
  authorized_pickup_name?: string;
  authorized_pickup_phone?: string;
  can_self_dismiss?: boolean;
};

export type SubscriptionInvoice = {
  id: string;
  reference: string;
  amount: number;
  standard_count: number;
  bus_count: number;
  payment_mode: string;
  status: string;
  created_at: string;
  receipt_html?: string | null;
};

export type NewStaffInput = {
  full_name: string;
  email?: string;
  phone?: string;
  pin: string;
  role: StaffRole;
  bus_route?: string;
};

export type SessionUser = {
  role: AppRole;
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  bus_route?: string | null;
  studentIds?: string[];
  schoolId?: string;
};

export type WhatsAppPreviewPayload = {
  toName: string;
  toPhone: string;
  message: string;
  title?: string;
  remaining?: WhatsAppPreviewPayload[];
  scanLogId?: string;
  careLogId?: string;
  careLogIds?: string[];
};

export type ToastTone = "success" | "error" | "info";

export type ToastMessage = {
  id: string;
  message: string;
  tone: ToastTone;
};
