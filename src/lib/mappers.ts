import { CUSTODY } from "./constants";
import { todayISODate } from "./format";
import { toAppRole } from "./auth-token";
import type {
  BusTrip,
  CareCategory,
  CareLog,
  PickupPass,
  PickupPerson,
  ScanAction,
  ScanLog,
  Section,
  StaffAccount,
  StaffRole,
  Student,
} from "./types";
import { inferUsesSchoolBus, subscriptionFromBus } from "./subscription";
import { SECTIONS } from "./types";

export type StudentRow = {
  id: string;
  full_name: string;
  class_section: string;
  bus_route: string | null;
  parent_name: string;
  parent_whatsapp: string;
  term_fee: number | string | null;
  fee_balance: number | string | null;
  uses_school_bus?: boolean | string | null;
  subscription_tier?: string | null;
  subscription_fee?: number | string | null;
  subscription_paid?: boolean | string | null;
  authorized_pickups: unknown;
  pickup_otp: string | null;
  custody_status?: string | null;
  last_custody_holder?: string | null;
  last_custody_at?: string | null;
  last_custody_time?: string | null;
  active_pickup_pass?: unknown;
  can_self_dismiss?: boolean | null;
  alert_channel_preference?: string | null;
  school_id?: string | null;
  created_at: string;
};

export type ScanRow = {
  id: string;
  student_id: string;
  event_type: string;
  picked_up_by: string | null;
  alert_status: string | null;
  parent_acknowledged?: boolean | string | null;
  acknowledged_at?: string | null;
  created_at: string;
  school_id?: string | null;
  students?: { full_name?: string | null } | { full_name?: string | null }[] | null;
};

export type CareRow = {
  id: string;
  student_id: string;
  category: string;
  status: string;
  notes: string | null;
  logged_by: string | null;
  alert_status?: string | null;
  parent_acknowledged?: boolean | string | null;
  acknowledged_at?: string | null;
  created_at: string;
  school_id?: string | null;
  students?: { full_name?: string | null } | { full_name?: string | null }[] | null;
};

export type StaffRow = Record<string, unknown>;

export type BusTripRow = {
  id: string;
  route_name?: string | null;
  driver_name?: string | null;
  is_active?: boolean | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
  speed_kmh?: number | string | null;
  last_updated?: string | null;
  school_id?: string | null;
};

const SCAN_ACTIONS: ScanAction[] = [
  "morning_checkin",
  "bus_boarding",
  "afternoon_pickup",
  "morning_bus_pickup",
  "bus_gate_handover",
  "walkin_checkin",
  "entrance_handover",
  "class_received",
  "afternoon_bus_boarding",
  "home_dropoff",
];

function asSection(value: string): Section {
  const trimmed = value.trim();
  if (!trimmed) return "Crèche";
  return (SECTIONS as readonly string[]).includes(trimmed)
    ? (trimmed as Section)
    : trimmed;
}

function staffField(row: StaffRow, keys: string[]): string | null {
  for (const key of keys) {
    const value = row[key];
    if (value == null) continue;
    const text = String(value).trim();
    if (text) return text;
  }
  return null;
}

function parsePickups(value: unknown): PickupPerson[] {
  const raw =
    typeof value === "string"
      ? (() => {
          try {
            return JSON.parse(value) as unknown;
          } catch {
            return [];
          }
        })()
      : value;
  if (!Array.isArray(raw)) return [];
  const pickups: PickupPerson[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const person = item as Record<string, unknown>;
    const name = String(person.name ?? "").trim();
    if (!name) continue;
    pickups.push({
      name,
      phone: String(person.phone ?? "").trim(),
      relationship: person.relationship
        ? String(person.relationship).trim()
        : undefined,
    });
  }
  return pickups;
}

function parsePickupPass(value: unknown): PickupPass | null {
  const raw =
    typeof value === "string"
      ? (() => {
          try {
            return JSON.parse(value) as unknown;
          } catch {
            return null;
          }
        })()
      : value;
  if (!raw || typeof raw !== "object") return null;
  const pass = raw as Record<string, unknown>;
  const name = String(pass.name ?? "").trim();
  const token = String(pass.token ?? "").trim();
  const pin = String(pass.pin ?? "").trim();
  if (!name || !token || !pin) return null;
  return {
    name,
    phone: String(pass.phone ?? "").trim(),
    relationship: String(pass.relationship ?? "Pickup assistant").trim(),
    pin,
    token,
    valid_on: String(pass.valid_on ?? todayISODate()),
    created_at: String(pass.created_at ?? new Date().toISOString()),
  };
}

function joinedName(
  students: ScanRow["students"] | CareRow["students"],
): string | null {
  if (!students) return null;
  if (Array.isArray(students)) return students[0]?.full_name ?? null;
  return students.full_name ?? null;
}

function asScanAction(value: string): ScanAction {
  return SCAN_ACTIONS.includes(value as ScanAction)
    ? (value as ScanAction)
    : "morning_checkin";
}

function asCareCategory(value: string): CareCategory {
  if (
    value === "nap_hygiene" ||
    value === "mood_learning" ||
    value === "health" ||
    value === "academics" ||
    value === "attendance" ||
    value === "conduct" ||
    value === "welfare" ||
    value === "exeat" ||
    value === "digest"
  ) {
    return value;
  }
  return "feeding";
}

function asBoolean(value: unknown): boolean {
  if (value === true || value === "true" || value === "t" || value === 1) return true;
  return false;
}

function asNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const next = Number(value);
  return Number.isFinite(next) ? next : null;
}

function looksLikeEmail(value: string | null): boolean {
  return Boolean(value && value.includes("@"));
}

function staffRoleFromDb(role: string): StaffRole {
  const appRole = toAppRole(role);
  return appRole === "parent" ? "admin" : appRole;
}

export function mapStudent(row: StudentRow): Student {
  const usesSchoolBus = inferUsesSchoolBus({
    uses_school_bus: row.uses_school_bus,
    bus_route: row.bus_route,
  });
  const subscription = subscriptionFromBus(usesSchoolBus);
  return {
    id: String(row.id),
    qr_code: String(row.id),
    full_name: String(row.full_name),
    section: asSection(String(row.class_section)),
    bus_route: row.bus_route ?? null,
    parent_name: String(row.parent_name),
    parent_whatsapp: String(row.parent_whatsapp),
    term_fee: Number(row.term_fee ?? 0),
    fee_balance: Number(row.fee_balance ?? 0),
    uses_school_bus: usesSchoolBus,
    subscription_tier: String(row.subscription_tier ?? "").trim() || subscription.subscription_tier,
    subscription_fee: Number(row.subscription_fee ?? subscription.subscription_fee) || subscription.subscription_fee,
    subscription_paid: asBoolean(row.subscription_paid),
    authorized_pickups: parsePickups(row.authorized_pickups),
    pickup_otp: row.pickup_otp ?? null,
    custody_status: row.custody_status || CUSTODY.home,
    last_custody_holder: row.last_custody_holder ?? null,
    last_custody_at: row.last_custody_at ?? row.last_custody_time ?? null,
    active_pickup_pass: parsePickupPass(row.active_pickup_pass),
    can_self_dismiss: asBoolean(row.can_self_dismiss),
    alert_channel_preference:
      row.alert_channel_preference === "in_app_only"
        ? "in_app_only"
        : "in_app_and_sms",
    created_at: String(row.created_at),
  };
}

export function mapScan(row: ScanRow): ScanLog {
  return {
    id: String(row.id),
    student_id: String(row.student_id),
    student_name: joinedName(row.students),
    action: asScanAction(String(row.event_type)),
    picked_up_by: row.picked_up_by ?? null,
    alert_status: row.alert_status ?? null,
    parent_acknowledged: asBoolean(row.parent_acknowledged),
    acknowledged_at: row.acknowledged_at ?? null,
    created_at: String(row.created_at),
  };
}

export function mapCare(row: CareRow): CareLog {
  const notes = row.notes ?? "";
  return {
    id: String(row.id),
    student_id: String(row.student_id),
    student_name: joinedName(row.students),
    category: asCareCategory(String(row.category)),
    action: notes || String(row.status),
    note: notes || null,
    status: String(row.status),
    logged_by: row.logged_by ?? null,
    urgent: String(row.status).toLowerCase() === "urgent",
    alert_status: row.alert_status ?? null,
    parent_acknowledged: asBoolean(row.parent_acknowledged),
    acknowledged_at: row.acknowledged_at ?? null,
    created_at: String(row.created_at),
  };
}

export function mapStaff(row: StaffRow): StaffAccount {
  const contact = staffField(row, ["phone_or_email"]);
  const email =
    staffField(row, ["email", "staff_email", "login_email", "username"]) ||
    (looksLikeEmail(contact) ? contact : null);
  const phone =
    staffField(row, ["phone", "phone_number", "whatsapp", "staff_phone"]) ||
    (contact && !looksLikeEmail(contact) ? contact : null);
  return {
    id: String(row.id ?? ""),
    full_name: staffField(row, ["full_name", "name", "staff_name"]) || "Staff",
    email,
    phone,
    pin: "",
    role: staffRoleFromDb(String(row.role ?? row.staff_role ?? row.account_role ?? "admin")),
    bus_route: staffField(row, [
      "assigned_route_or_class",
      "bus_route",
      "route",
      "assigned_route",
    ]),
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

export function mapBusTrip(row: BusTripRow): BusTrip {
  return {
    id: String(row.id),
    route_name: row.route_name ?? null,
    driver_name: row.driver_name ?? null,
    is_active: asBoolean(row.is_active),
    latitude: asNumber(row.latitude),
    longitude: asNumber(row.longitude),
    speed_kmh: asNumber(row.speed_kmh),
    last_updated: row.last_updated ?? null,
  };
}

export function staffLoginFields(row: StaffRow): {
  id: string;
  fullName: string;
  role: string;
  phoneOrEmail: string;
  accessPin: string;
  assignedRouteOrClass: string | null;
  schoolId: string;
} | null {
  const phoneOrEmail = staffField(row, ["phone_or_email", "email", "phone"]);
  const accessPin = staffField(row, ["access_pin", "pin", "pin_code", "staff_pin"]);
  const schoolId = staffField(row, ["school_id"]);
  if (!phoneOrEmail || !accessPin || !schoolId) return null;
  return {
    id: String(row.id ?? ""),
    fullName: staffField(row, ["full_name", "name"]) || "Staff",
    role: String(row.role ?? "admin"),
    phoneOrEmail,
    accessPin,
    assignedRouteOrClass: staffField(row, [
      "assigned_route_or_class",
      "bus_route",
    ]),
    schoolId,
  };
}

export function missingRelation(message: string): boolean {
  return /could not find the table|schema cache|does not exist|staff_accounts|school_profile/i.test(
    message,
  );
}

export function missingColumn(message: string): boolean {
  return /could not find the .* column|column .* does not exist/i.test(message);
}
