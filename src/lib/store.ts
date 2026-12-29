import {
  generateOtp,
  normalizePhone,
  phonesMatch,
  startOfTodayISO,
} from "./format";
import { friendlyError, getSupabase } from "./supabase";
import type {
  CareCategory,
  CareLog,
  NewStudentInput,
  PickupPerson,
  ScanAction,
  ScanLog,
  Section,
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

function asSection(value: string): Section {
  return (SECTIONS as readonly string[]).includes(value)
    ? (value as Section)
    : "Crèche";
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

function joinedName(
  students: ScanRow["students"] | CareRow["students"],
): string | null {
  if (!students) return null;
  if (Array.isArray(students)) return students[0]?.full_name ?? null;
  return students.full_name ?? null;
}

function asScanAction(value: string): ScanAction {
  if (value === "bus_boarding" || value === "afternoon_pickup") return value;
  return "morning_checkin";
}

function asCareCategory(value: string): CareCategory {
  if (
    value === "nap_hygiene" ||
    value === "mood_learning" ||
    value === "health"
  ) {
    return value;
  }
  return "feeding";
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

function raise(error: { message: string } | null): never {
  throw new Error(friendlyError(error ?? new Error("Unknown database error")));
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
  const payload = {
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
  };

  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("students")
    .insert(payload)
    .select("*")
    .single();
  if (error) raise(error);
  return mapStudent(data as StudentRow);
}

export async function updateStudent(
  id: string,
  patch: Record<string, unknown>,
): Promise<Student> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("students")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (error) raise(error);
  return mapStudent(data as StudentRow);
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

export async function listTodayCareLogs(): Promise<CareLog[]> {
  return selectCareLogs({ todayOnly: true });
}

export async function listStudentCareLogs(studentId: string): Promise<CareLog[]> {
  const logs = await selectCareLogs({ studentId, todayOnly: true });
  return logs.slice().sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function addCareLog(input: {
  student_id: string;
  category: CareLog["category"];
  action: string;
  temperature?: number | null;
  note?: string | null;
  urgent?: boolean;
}): Promise<CareLog> {
  const notes = [
    input.action,
    input.temperature != null ? `${input.temperature.toFixed(1)}°C` : null,
    input.note?.trim() || null,
  ]
    .filter(Boolean)
    .join(" · ");

  const payload = {
    student_id: input.student_id,
    category: input.category,
    status: input.urgent ? "urgent" : "logged",
    notes,
    logged_by: "Class Teacher",
  };

  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("care_logs")
    .insert(payload)
    .select("*, students(full_name)")
    .single();
  if (error) {
    const fallback = await supabase
      .from("care_logs")
      .insert(payload)
      .select("*")
      .single();
    if (fallback.error) raise(fallback.error);
    return mapCare(fallback.data as CareRow);
  }
  return mapCare(data as CareRow);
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

export async function payFeeBalance(studentId: string): Promise<Student> {
  return updateStudent(studentId, { fee_balance: 0 });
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
