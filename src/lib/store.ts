import { CUSTODY, DEMO_STAFF } from "./constants";
import { deriveCustodyFromScans } from "./custody";
import {
  DEFAULT_SCHOOL_PROFILE,
  normalizeSchoolProfile,
  readSchoolProfile,
  writeSchoolProfile,
  type SchoolProfile,
} from "./school-profile";
import {
  generateOtp,
  normalizePhone,
  phonesMatch,
  startOfTodayISO,
  todayISODate,
} from "./format";
import { friendlyError, getSupabase } from "./supabase";
import type {
  CareCategory,
  BusTrip,
  CareLog,
  NewStaffInput,
  NewStudentInput,
  PickupPass,
  PickupPerson,
  ScanAction,
  ScanLog,
  Section,
  SessionUser,
  StaffAccount,
  StaffRole,
  Student,
} from "./types";
import { SECTIONS } from "./types";

type StudentRow = {
  id: string;
  full_name: string;
  class_section: string;
  bus_route: string | null;
  parent_name: string;
  parent_whatsapp: string;
  term_fee: number | string | null;
  fee_balance: number | string | null;
  authorized_pickups: unknown;
  pickup_otp: string | null;
  custody_status?: string | null;
  last_custody_holder?: string | null;
  last_custody_at?: string | null;
  last_custody_time?: string | null;
  active_pickup_pass?: unknown;
  can_self_dismiss?: boolean | null;
  created_at: string;
};

type ScanRow = {
  id: string;
  student_id: string;
  event_type: string;
  picked_up_by: string | null;
  alert_status: string | null;
  created_at: string;
  students?: { full_name?: string | null } | { full_name?: string | null }[] | null;
};

type CareRow = {
  id: string;
  student_id: string;
  category: string;
  status: string;
  notes: string | null;
  logged_by: string | null;
  created_at: string;
  students?: { full_name?: string | null } | { full_name?: string | null }[] | null;
};

type StaffRow = Record<string, unknown>;

type BusTripRow = {
  id: string;
  route_name?: string | null;
  driver_name?: string | null;
  is_active?: boolean | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
  speed_kmh?: number | string | null;
  last_updated?: string | null;
};

const SCAN_ACTIONS: ScanAction[] = [
  "morning_checkin",
  "bus_boarding",
  "afternoon_pickup",
  "morning_bus_pickup",
  "bus_gate_handover",
  "walkin_checkin",
  "class_received",
  "afternoon_bus_boarding",
  "home_dropoff",
];

function asSection(value: string): Section {
  return (SECTIONS as readonly string[]).includes(value)
    ? (value as Section)
    : "Crèche";
}

function asStaffRole(value: string): StaffRole {
  const role = value.toLowerCase();
  if (role.includes("gate") || role.includes("security") || role.includes("guard")) {
    return "gate";
  }
  if (role.includes("driver") || role.includes("bus")) return "driver";
  if (
    role.includes("teacher") ||
    role.includes("creche") ||
    role.includes("crèche") ||
    role.includes("care")
  ) {
    return "teacher";
  }
  return "admin";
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

function mapStudent(row: StudentRow): Student {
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
    authorized_pickups: parsePickups(row.authorized_pickups),
    pickup_otp: row.pickup_otp ?? null,
    custody_status: row.custody_status || CUSTODY.home,
    last_custody_holder: row.last_custody_holder ?? null,
    last_custody_at: row.last_custody_at ?? row.last_custody_time ?? null,
    active_pickup_pass: parsePickupPass(row.active_pickup_pass),
    can_self_dismiss: asBoolean(row.can_self_dismiss),
    created_at: String(row.created_at),
  };
}

function mapScan(row: ScanRow): ScanLog {
  return {
    id: String(row.id),
    student_id: String(row.student_id),
    student_name: joinedName(row.students),
    action: asScanAction(String(row.event_type)),
    picked_up_by: row.picked_up_by ?? null,
    alert_status: row.alert_status ?? null,
    created_at: String(row.created_at),
  };
}

function mapCare(row: CareRow): CareLog {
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
    created_at: String(row.created_at),
  };
}

function looksLikeEmail(value: string | null): boolean {
  return Boolean(value && value.includes("@"));
}

function mapStaff(row: StaffRow): StaffAccount {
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
    pin: staffField(row, ["pin", "pin_code", "staff_pin", "login_pin", "access_pin", "passcode"]) || "",
    role: asStaffRole(String(row.role ?? row.staff_role ?? row.account_role ?? "admin")),
    bus_route: staffField(row, [
      "bus_route",
      "route",
      "assigned_route",
      "assigned_route_or_class",
    ]),
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

function asNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const next = Number(value);
  return Number.isFinite(next) ? next : null;
}

function mapBusTrip(row: BusTripRow): BusTrip {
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

function withLiveCustodyColumns(patch: Record<string, unknown>): Record<string, unknown> {
  const next = { ...patch };
  if ("last_custody_at" in next && !("last_custody_time" in next)) {
    next.last_custody_time = next.last_custody_at;
  }
  return next;
}

function raise(error: { message: string } | null): never {
  throw new Error(friendlyError(error ?? new Error("Unknown database error")));
}

function missingRelation(message: string): boolean {
  return /could not find the table|schema cache|does not exist|staff_accounts|school_profile/i.test(
    message,
  );
}

function missingColumn(message: string): boolean {
  return /could not find the .* column|column .* does not exist/i.test(message);
}

export function applyDerivedCustody(
  students: Student[],
  scans: ScanLog[],
): Student[] {
  return students.map((student) => {
    if (student.last_custody_at || student.custody_status !== CUSTODY.home) {
      return student;
    }
    const studentScans = scans.filter((log) => log.student_id === student.id);
    if (studentScans.length === 0) return student;
    const derived = deriveCustodyFromScans(studentScans);
    return {
      ...student,
      custody_status: derived.status,
      last_custody_holder: derived.holder,
      last_custody_at: derived.at,
    };
  });
}

export async function listStudents(): Promise<Student[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("students")
    .select("*")
    .order("full_name");
  if (error) raise(error);
  return ((data ?? []) as StudentRow[]).map(mapStudent);
}

export async function getStudent(id: string): Promise<Student> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("students")
    .select("*")
    .eq("id", id)
    .single();
  if (error) raise(error);
  return mapStudent(data as StudentRow);
}

export async function findStudentsByWhatsApp(phone: string): Promise<Student[]> {
  const students = await listStudents();
  return students.filter((student) =>
    phonesMatch(student.parent_whatsapp, phone),
  );
}

export async function addStudent(input: NewStudentInput): Promise<Student> {
  const payload: Record<string, unknown> = {
    full_name: input.full_name.trim(),
    class_section: input.section,
    bus_route: input.bus_route?.trim() || null,
    parent_name: input.parent_name.trim(),
    parent_whatsapp: normalizePhone(input.parent_whatsapp),
    term_fee: Number(input.term_fee) || 0,
    fee_balance: Number(input.fee_balance) || 0,
    authorized_pickups: input.authorized_pickups
      .filter((person) => person.name.trim())
      .map((person) => ({
        name: person.name.trim(),
        phone: normalizePhone(person.phone),
        relationship: person.relationship?.trim() || undefined,
      })),
    pickup_otp: null,
    custody_status: CUSTODY.home,
    last_custody_holder: "Parent / Home",
    last_custody_at: new Date().toISOString(),
    last_custody_time: new Date().toISOString(),
    active_pickup_pass: null,
    can_self_dismiss: false,
  };

  const supabase = getSupabase();
  const first = await supabase.from("students").insert(payload).select("*").single();
  if (!first.error) return mapStudent(first.data as StudentRow);
  if (!missingColumn(first.error.message)) raise(first.error);

  const retryPayload = { ...payload };
  if (/last_custody_at/i.test(first.error.message)) delete retryPayload.last_custody_at;
  if (/last_custody_time/i.test(first.error.message)) delete retryPayload.last_custody_time;
  if (
    retryPayload.last_custody_at !== payload.last_custody_at ||
    retryPayload.last_custody_time !== payload.last_custody_time
  ) {
    const retry = await supabase.from("students").insert(retryPayload).select("*").single();
    if (!retry.error) return mapStudent(retry.data as StudentRow);
    if (!missingColumn(retry.error.message)) raise(retry.error);
  }

  const fallbackPayload = { ...retryPayload };
  delete fallbackPayload.custody_status;
  delete fallbackPayload.last_custody_holder;
  delete fallbackPayload.last_custody_at;
  delete fallbackPayload.last_custody_time;
  delete fallbackPayload.active_pickup_pass;
  delete fallbackPayload.can_self_dismiss;
  const fallback = await supabase
    .from("students")
    .insert(fallbackPayload)
    .select("*")
    .single();
  if (fallback.error) raise(fallback.error);
  return mapStudent(fallback.data as StudentRow);
}

export async function updateStudent(
  id: string,
  patch: Record<string, unknown>,
): Promise<Student> {
  const supabase = getSupabase();
  const livePatch = withLiveCustodyColumns(patch);
  const { data, error } = await supabase
    .from("students")
    .update(livePatch)
    .eq("id", id)
    .select("*")
    .single();
  if (!error) return mapStudent(data as StudentRow);
  if (!missingColumn(error.message)) raise(error);

  const retryPatch = { ...livePatch };
  if (/last_custody_at/i.test(error.message)) delete retryPatch.last_custody_at;
  if (/last_custody_time/i.test(error.message)) delete retryPatch.last_custody_time;
  if (
    retryPatch.last_custody_at !== livePatch.last_custody_at ||
    retryPatch.last_custody_time !== livePatch.last_custody_time
  ) {
    const retry = await supabase
      .from("students")
      .update(retryPatch)
      .eq("id", id)
      .select("*")
      .single();
    if (!retry.error) return mapStudent(retry.data as StudentRow);
    if (!missingColumn(retry.error.message)) raise(retry.error);
  }

  const fallbackPatch = { ...retryPatch };
  delete fallbackPatch.custody_status;
  delete fallbackPatch.last_custody_holder;
  delete fallbackPatch.last_custody_at;
  delete fallbackPatch.last_custody_time;
  delete fallbackPatch.active_pickup_pass;
  delete fallbackPatch.can_self_dismiss;
  if (Object.keys(fallbackPatch).length === 0) {
    if ("can_self_dismiss" in patch) {
      throw new Error(
        "Run schema.sql so students.can_self_dismiss exists, then try again.",
      );
    }
    return getStudent(id);
  }
  const fallback = await supabase
    .from("students")
    .update(fallbackPatch)
    .eq("id", id)
    .select("*")
    .single();
  if (fallback.error) raise(fallback.error);
  return mapStudent(fallback.data as StudentRow);
}

async function selectScanLogs(filter?: {
  studentId?: string;
  todayOnly?: boolean;
}): Promise<ScanLog[]> {
  const supabase = getSupabase();
  let query = supabase
    .from("scan_logs")
    .select("*, students(full_name)")
    .order("created_at", { ascending: false });
  if (filter?.studentId) query = query.eq("student_id", filter.studentId);
  if (filter?.todayOnly) query = query.gte("created_at", startOfTodayISO());
  const joined = await query;
  if (!joined.error) {
    return ((joined.data ?? []) as ScanRow[]).map(mapScan);
  }

  let fallback = supabase
    .from("scan_logs")
    .select("*")
    .order("created_at", { ascending: false });
  if (filter?.studentId) fallback = fallback.eq("student_id", filter.studentId);
  if (filter?.todayOnly) fallback = fallback.gte("created_at", startOfTodayISO());
  const plain = await fallback;
  if (plain.error) raise(plain.error);
  return ((plain.data ?? []) as ScanRow[]).map(mapScan);
}

async function selectCareLogs(filter?: {
  studentId?: string;
  todayOnly?: boolean;
}): Promise<CareLog[]> {
  const supabase = getSupabase();
  let query = supabase
    .from("care_logs")
    .select("*, students(full_name)")
    .order("created_at", { ascending: false });
  if (filter?.studentId) query = query.eq("student_id", filter.studentId);
  if (filter?.todayOnly) query = query.gte("created_at", startOfTodayISO());
  const joined = await query;
  if (!joined.error) {
    return ((joined.data ?? []) as CareRow[]).map(mapCare);
  }

  let fallback = supabase
    .from("care_logs")
    .select("*")
    .order("created_at", { ascending: false });
  if (filter?.studentId) fallback = fallback.eq("student_id", filter.studentId);
  if (filter?.todayOnly) fallback = fallback.gte("created_at", startOfTodayISO());
  const plain = await fallback;
  if (plain.error) raise(plain.error);
  return ((plain.data ?? []) as CareRow[]).map(mapCare);
}

export async function listTodayScanLogs(): Promise<ScanLog[]> {
  return selectScanLogs({ todayOnly: true });
}

export async function listStudentScanLogs(studentId: string): Promise<ScanLog[]> {
  const logs = await selectScanLogs({ studentId, todayOnly: true });
  return logs.slice().sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function addScanLog(input: {
  student_id: string;
  action: ScanAction;
  picked_up_by?: string | null;
}): Promise<ScanLog> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("scan_logs")
    .insert({
      student_id: input.student_id,
      event_type: input.action,
      picked_up_by: input.picked_up_by ?? null,
      alert_status: "WhatsApp Sent",
    })
    .select("*, students(full_name)")
    .single();
  if (error) {
    const fallback = await supabase
      .from("scan_logs")
      .insert({
        student_id: input.student_id,
        event_type: input.action,
        picked_up_by: input.picked_up_by ?? null,
        alert_status: "WhatsApp Sent",
      })
      .select("*")
      .single();
    if (fallback.error) raise(fallback.error);
    return mapScan(fallback.data as ScanRow);
  }
  return mapScan(data as ScanRow);
}

export async function transferCustody(input: {
  student_id: string;
  action: ScanAction;
  status: string;
  holder: string;
}): Promise<{ student: Student; log: ScanLog }> {
  const log = await addScanLog({
    student_id: input.student_id,
    action: input.action,
    picked_up_by: input.holder,
  });
  const student = await updateStudent(input.student_id, {
    custody_status: input.status,
    last_custody_holder: input.holder,
    last_custody_at: log.created_at,
    last_custody_time: log.created_at,
  });
  return {
    student: {
      ...student,
      custody_status: input.status,
      last_custody_holder: input.holder,
      last_custody_at: log.created_at,
    },
    log,
  };
}

export async function listTodayCareLogs(): Promise<CareLog[]> {
  return selectCareLogs({ todayOnly: true });
}

export async function listStudentCareLogs(studentId: string): Promise<CareLog[]> {
  const logs = await selectCareLogs({ studentId, todayOnly: true });
  return logs.slice().sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function addCareLog(input: CareLogInput): Promise<CareLog> {
  const [log] = await addCareLogs([input]);
  if (!log) throw new Error("Could not save the care update.");
  return log;
}

export type CareLogInput = {
  student_id: string;
  category: CareLog["category"];
  action: string;
  temperature?: number | null;
  note?: string | null;
  urgent?: boolean;
  logged_by?: string | null;
};

function carePayload(input: CareLogInput) {
  const notes = [
    input.action,
    input.temperature != null ? `${input.temperature.toFixed(1)}°C` : null,
    input.note?.trim() || null,
  ]
    .filter(Boolean)
    .join(" · ");

  return {
    student_id: input.student_id,
    category: input.category,
    status: input.urgent ? "urgent" : "logged",
    notes,
    logged_by: input.logged_by || "Class Teacher",
  };
}

export async function addCareLogs(inputs: CareLogInput[]): Promise<CareLog[]> {
  if (inputs.length === 0) return [];
  const payloads = inputs.map(carePayload);
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("care_logs")
    .insert(payloads)
    .select("*, students(full_name)");
  if (!error) {
    return ((data ?? []) as CareRow[]).map(mapCare);
  }

  const fallback = await supabase.from("care_logs").insert(payloads).select("*");
  if (fallback.error) raise(fallback.error);
  return ((fallback.data ?? []) as CareRow[]).map(mapCare);
}

export async function generatePickupOtp(studentId: string): Promise<string> {
  const otp = generateOtp();
  await updateStudent(studentId, { pickup_otp: otp });
  return otp;
}

export async function verifyPickupOtp(
  studentId: string,
  otp: string,
): Promise<boolean> {
  const student = await getStudent(studentId);
  return Boolean(student.pickup_otp) && student.pickup_otp === otp.trim();
}

export function isOtpValid(student: Student, otp: string): boolean {
  return Boolean(student.pickup_otp) && student.pickup_otp === otp.trim();
}

export async function createPickupPass(
  studentId: string,
  input: { name: string; phone: string; relationship: string },
): Promise<PickupPass> {
  const pass: PickupPass = {
    name: input.name.trim(),
    phone: normalizePhone(input.phone),
    relationship: input.relationship.trim() || "Pickup assistant",
    pin: generateOtp(),
    token: crypto.randomUUID(),
    valid_on: todayISODate(),
    created_at: new Date().toISOString(),
  };
  await updateStudent(studentId, {
    active_pickup_pass: pass,
    pickup_otp: pass.pin,
  });
  return pass;
}

export function isPickupPassValid(student: Student, token: string, pin?: string): boolean {
  const pass = student.active_pickup_pass;
  if (!pass) return false;
  if (pass.valid_on !== todayISODate()) return false;
  if (pass.token !== token.trim()) return false;
  if (pin && pass.pin !== pin.trim()) return false;
  return true;
}

export function findStudentByPickupPass(
  students: Student[],
  code: string,
): { student: Student; token: string } | null {
  const value = code.trim();
  const match = value.match(/^PEPASS:([^:]+):(.+)$/i);
  if (!match) return null;
  const student = students.find((item) => item.id === match[1]);
  if (!student) return null;
  return { student, token: match[2] };
}

export function pickupPassQrValue(studentId: string, token: string): string {
  return `PEPASS:${studentId}:${token}`;
}

export async function payFeeBalance(studentId: string): Promise<Student> {
  return updateStudent(studentId, { fee_balance: 0 });
}

export async function setSelfDismiss(
  studentId: string,
  canSelfDismiss: boolean,
): Promise<Student> {
  return updateStudent(studentId, { can_self_dismiss: canSelfDismiss });
}

export function findStudentByQr(
  students: Student[],
  code: string,
): Student | undefined {
  const value = code.trim();
  return students.find(
    (student) => student.qr_code === value || student.id === value,
  );
}

export async function listStaff(): Promise<StaffAccount[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("staff_accounts")
    .select("*")
    .order("full_name");
  if (error) {
    if (missingRelation(error.message)) return demoStaffAccounts();
    raise(error);
  }
  return ((data ?? []) as StaffRow[]).map(mapStaff);
}

export async function ensureDemoStaff(): Promise<StaffAccount[]> {
  try {
    const existing = await listStaff();
    const emails = new Set(
      existing.map((staff) => staff.email?.toLowerCase()).filter(Boolean),
    );
    const missing = DEMO_STAFF.filter((demo) => !emails.has(demo.email));
    if (missing.length === 0) return existing;
    const supabase = getSupabase();
    const { error } = await supabase.from("staff_accounts").insert(
      missing.map((demo) => ({
        full_name: demo.name,
        email: demo.email,
        pin: demo.pin,
        role: demo.role,
        bus_route: demo.role === "driver" ? "Bus A" : null,
      })),
    );
    if (error && !missingRelation(error.message)) {
      return existing.length ? existing : demoStaffAccounts();
    }
    return listStaff();
  } catch {
    return demoStaffAccounts();
  }
}

export async function addStaff(input: NewStaffInput): Promise<StaffAccount> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("staff_accounts")
    .insert({
      full_name: input.full_name.trim(),
      email: input.email?.trim().toLowerCase() || null,
      phone: input.phone ? normalizePhone(input.phone) : null,
      pin: input.pin.trim(),
      role: input.role,
      bus_route: input.bus_route?.trim() || null,
    })
    .select("*")
    .single();
  if (error) raise(error);
  return mapStaff(data as StaffRow);
}

export async function deleteStaff(id: string): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.from("staff_accounts").delete().eq("id", id);
  if (error) raise(error);
}

export async function loginStaff(
  identifier: string,
  pin: string,
): Promise<SessionUser> {
  const staffList = await ensureDemoStaff();
  const needle = identifier.trim().toLowerCase();
  const pinValue = pin.trim();
  const match =
    staffList.find((staff) => {
      const emailMatch = staff.email?.toLowerCase() === needle;
      const phoneMatch = staff.phone ? phonesMatch(staff.phone, identifier) : false;
      return (emailMatch || phoneMatch) && staff.pin === pinValue;
    }) ||
    demoStaffAccounts().find((staff) => {
      const emailMatch = staff.email?.toLowerCase() === needle;
      return emailMatch && staff.pin === pinValue;
    });
  if (!match) {
    throw new Error("Those staff details do not match a ParentEase account.");
  }
  return {
    role: match.role,
    id: match.id,
    name: match.full_name,
    email: match.email,
    phone: match.phone,
    bus_route: match.bus_route,
  };
}

export async function loginParent(phone: string): Promise<SessionUser> {
  const children = await findStudentsByWhatsApp(phone);
  if (children.length === 0) {
    throw new Error("No student is linked to that WhatsApp number.");
  }
  return {
    role: "parent",
    id: normalizePhone(phone),
    name: children[0].parent_name,
    phone: normalizePhone(phone),
    studentIds: children.map((child) => child.id),
  };
}

export async function loadSchoolProfile(): Promise<SchoolProfile> {
  const local = readSchoolProfile();
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("school_profile")
      .select("school_name, neighborhood")
      .eq("id", "default")
      .maybeSingle();
    if (error) {
      if (missingRelation(error.message)) return local;
      throw new Error(friendlyError(error));
    }
    if (!data) return local;
    const storedName = String(data.school_name ?? local.school_name);
    const next = normalizeSchoolProfile({
      school_name: storedName,
      neighborhood: String(data.neighborhood ?? local.neighborhood),
    });
    if (storedName.trim() !== next.school_name) {
      return saveSchoolProfile(next);
    }
    return writeSchoolProfile(next);
  } catch {
    return local.school_name ? local : { ...DEFAULT_SCHOOL_PROFILE };
  }
}

export async function saveSchoolProfile(
  input: Partial<SchoolProfile>,
): Promise<SchoolProfile> {
  const next = writeSchoolProfile(input);
  try {
    const supabase = getSupabase();
    const { error } = await supabase.from("school_profile").upsert({
      id: "default",
      school_name: next.school_name,
      neighborhood: next.neighborhood,
      updated_at: new Date().toISOString(),
    });
    if (error && !missingRelation(error.message)) {
      throw new Error(friendlyError(error));
    }
  } catch (err) {
    if (err instanceof Error && !missingRelation(err.message)) {
      throw err;
    }
  }
  return next;
}

async function findTripByRoute(routeName: string): Promise<BusTrip | null> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("bus_trips")
    .select("*")
    .eq("route_name", routeName)
    .order("last_updated", { ascending: false })
    .limit(1);
  if (error) {
    if (missingRelation(error.message) || missingColumn(error.message)) return null;
    raise(error);
  }
  const row = ((data ?? []) as BusTripRow[])[0];
  return row ? mapBusTrip(row) : null;
}

export async function getBusTripForRoute(routeName: string | null | undefined): Promise<BusTrip | null> {
  const route = routeName?.trim();
  if (!route) return null;
  return findTripByRoute(route);
}

export async function startBusTrip(input: {
  route_name: string;
  driver_name: string;
}): Promise<BusTrip | null> {
  const supabase = getSupabase();
  const existing = await findTripByRoute(input.route_name);
  const payload = {
    route_name: input.route_name,
    driver_name: input.driver_name,
    is_active: true,
    last_updated: new Date().toISOString(),
  };
  if (existing) {
    const { data, error } = await supabase
      .from("bus_trips")
      .update(payload)
      .eq("id", existing.id)
      .select("*")
      .single();
    if (error) raise(error);
    return mapBusTrip(data as BusTripRow);
  }
  const { data, error } = await supabase.from("bus_trips").insert(payload).select("*").single();
  if (error) raise(error);
  return mapBusTrip(data as BusTripRow);
}

export async function updateBusTripLocation(input: {
  route_name: string;
  driver_name: string;
  latitude: number;
  longitude: number;
  speed_kmh: number;
}): Promise<void> {
  const supabase = getSupabase();
  const existing = await findTripByRoute(input.route_name);
  const payload = {
    route_name: input.route_name,
    driver_name: input.driver_name,
    is_active: true,
    latitude: input.latitude,
    longitude: input.longitude,
    speed_kmh: input.speed_kmh,
    last_updated: new Date().toISOString(),
  };
  if (existing) {
    const { error } = await supabase.from("bus_trips").update(payload).eq("id", existing.id);
    if (error) raise(error);
    return;
  }
  const { error } = await supabase.from("bus_trips").insert(payload);
  if (error) raise(error);
}

export async function stopBusTrip(routeName: string): Promise<void> {
  const existing = await findTripByRoute(routeName);
  if (!existing) return;
  const supabase = getSupabase();
  const { error } = await supabase
    .from("bus_trips")
    .update({
      is_active: false,
      latitude: null,
      longitude: null,
      speed_kmh: null,
      last_updated: new Date().toISOString(),
    })
    .eq("id", existing.id);
  if (error) raise(error);
}

function demoStaffAccounts(): StaffAccount[] {
  return DEMO_STAFF.map((demo) => ({
    id: `demo-${demo.role}`,
    full_name: demo.name,
    email: demo.email,
    phone: null,
    pin: demo.pin,
    role: demo.role,
    bus_route: demo.role === "driver" ? "Bus A" : null,
    created_at: new Date().toISOString(),
  }));
}
