import "server-only";

import { CUSTODY, ROLE_LABELS, staffCustodyHolder } from "./constants";
import {
  canReceiveAtEntrance,
  deriveCustodyFromScans,
  isAtEntrance,
  isInClass,
  isOnAfternoonBus,
  isOnMorningBus,
} from "./custody";
import { ApiError } from "./api-guard";
import { friendlyError } from "./errors";
import {
  generateOtp,
  normalizePhone,
  phonesMatch,
  startOfTodayISO,
  todayISODate,
} from "./format";
import {
  mapBusTrip,
  mapCare,
  mapScan,
  mapStaff,
  mapStudent,
  missingColumn,
  missingRelation,
  staffLoginFields,
  type BusTripRow,
  type CareRow,
  type ScanRow,
  type StaffRow,
  type StudentRow,
} from "./mappers";
import {
  DEFAULT_SCHOOL_PROFILE,
  normalizeRetentionDays,
  normalizeSchoolProfile,
  type SchoolProfile,
} from "./school-profile";
import {
  notificationFromCare,
  notificationFromScan,
  normalizeAlertChannelPreference,
  type AlertChannelPreference,
  type ParentNotification,
} from "./parent-notifications";
import { whatsappAlertStatus } from "./delivery-status";
import { dispatchParentAlert } from "./parent-notify";
import { inferUsesSchoolBus, subscriptionFromBus } from "./subscription";
import { getSupabaseServer } from "./supabaseServer";
import { toAppRole, toDbRole, type SessionPayload } from "./auth-token";
import type {
  AppRole,
  BusTrip,
  CareLog,
  BulkStudentInput,
  NewStaffInput,
  NewStudentInput,
  PickupPass,
  ScanAction,
  ScanLog,
  StaffAccount,
  Student,
} from "./types";

export type CareLogInput = {
  student_id: string;
  category: CareLog["category"];
  action: string;
  temperature?: number | null;
  note?: string | null;
  urgent?: boolean;
  logged_by?: string | null;
};

function raise(error: { message: string } | null): never {
  throw new Error(friendlyError(error ?? new Error("Unknown database error")));
}

function withLiveCustodyColumns(patch: Record<string, unknown>): Record<string, unknown> {
  const next = { ...patch };
  if ("last_custody_at" in next && !("last_custody_time" in next)) {
    next.last_custody_time = next.last_custody_at;
  }
  return next;
}

export function applyDerivedCustody(students: Student[], scans: ScanLog[]): Student[] {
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

export async function findStaffForLogin(identifier: string, pin: string) {
  const supabase = getSupabaseServer();
  const { data, error } = await supabase.from("staff_accounts").select("*");
  if (error) raise(error);
  const needle = identifier.trim().toLowerCase();
  const pinValue = pin.trim();
  for (const row of (data ?? []) as StaffRow[]) {
    const staff = staffLoginFields(row);
    if (!staff) continue;
    const emailMatch = staff.phoneOrEmail.toLowerCase() === needle;
    const phoneMatch = phonesMatch(staff.phoneOrEmail, identifier);
    if ((emailMatch || phoneMatch) && staff.accessPin === pinValue) {
      return staff;
    }
  }
  return null;
}

export async function findDemoParentWhatsApp(): Promise<string | null> {
  const supabase = getSupabaseServer();
  const { data, error } = await supabase
    .from("students")
    .select("parent_whatsapp")
    .order("full_name")
    .limit(1);
  if (error) raise(error);
  const phone = String(data?.[0]?.parent_whatsapp ?? "").trim();
  return phone || null;
}

export async function findParentLogin(phone: string): Promise<{
  schoolId: string;
  parentWhatsapp: string;
  parentName: string;
  studentIds: string[];
} | null> {
  const supabase = getSupabaseServer();
  const { data, error } = await supabase.from("students").select("*");
  if (error) raise(error);
  const normalized = normalizePhone(phone);
  const matches = ((data ?? []) as StudentRow[]).filter((row) =>
    phonesMatch(String(row.parent_whatsapp ?? ""), normalized),
  );
  if (matches.length === 0) return null;
  const schoolId = String(matches[0].school_id ?? "").trim();
  if (!schoolId) return null;
  const sameSchool = matches.filter(
    (row) => String(row.school_id ?? "").trim() === schoolId,
  );
  return {
    schoolId,
    parentWhatsapp: normalizePhone(phone),
    parentName: String(sameSchool[0].parent_name ?? "Parent"),
    studentIds: sameSchool.map((row) => String(row.id)),
  };
}

async function parentStudentIds(session: SessionPayload): Promise<string[]> {
  const children = await listStudentsForSession(session);
  return children.map((child) => child.id);
}

export async function listStudentsForSession(
  session: SessionPayload,
): Promise<Student[]> {
  const supabase = getSupabaseServer();
  const { data, error } = await supabase
    .from("students")
    .select("*")
    .eq("school_id", session.schoolId)
    .order("full_name");
  if (error) raise(error);
  const students = ((data ?? []) as StudentRow[]).map(mapStudent);
  if (session.role === "parent") {
    const phone = session.parentWhatsapp || "";
    return students.filter((student) =>
      phonesMatch(student.parent_whatsapp, phone),
    );
  }
  return students;
}

export async function getStudentForSession(
  session: SessionPayload,
  id: string,
): Promise<Student> {
  const students = await listStudentsForSession(session);
  const student = students.find((item) => item.id === id);
  if (!student) {
    throw new Error("That student is not available for this school account.");
  }
  return student;
}

export async function addStudent(
  session: SessionPayload,
  input: NewStudentInput,
): Promise<Student> {
  const schoolId = session.schoolId?.trim();
  if (!schoolId) {
    throw new Error("Cannot save a student without a school_id.");
  }

  const usesSchoolBus = inferUsesSchoolBus(input);
  const subscription = subscriptionFromBus(usesSchoolBus);
  const payload: Record<string, unknown> = {
    school_id: schoolId,
    full_name: input.full_name.trim(),
    class_section: input.section,
    bus_route: usesSchoolBus ? input.bus_route?.trim() || "Bus A" : null,
    parent_name: input.parent_name.trim(),
    parent_whatsapp: normalizePhone(input.parent_whatsapp),
    term_fee: subscription.subscription_fee,
    fee_balance: 0,
    uses_school_bus: subscription.uses_school_bus,
    subscription_tier: subscription.subscription_tier,
    subscription_fee: subscription.subscription_fee,
    subscription_paid: false,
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

  const supabase = getSupabaseServer();
  const first = await supabase.from("students").insert(payload).select("*").single();
  if (!first.error) return mapStudent(first.data as StudentRow);
  if (!missingColumn(first.error.message)) raise(first.error);

  const retryPayload = { ...payload };
  if (/last_custody_at/i.test(first.error.message)) delete retryPayload.last_custody_at;
  if (/last_custody_time/i.test(first.error.message)) delete retryPayload.last_custody_time;
  const retry = await supabase.from("students").insert(retryPayload).select("*").single();
  if (!retry.error) return mapStudent(retry.data as StudentRow);
  if (!missingColumn(retry.error.message)) raise(retry.error);

  const fallbackPayload = { ...retryPayload };
  delete fallbackPayload.custody_status;
  delete fallbackPayload.last_custody_holder;
  delete fallbackPayload.last_custody_at;
  delete fallbackPayload.last_custody_time;
  delete fallbackPayload.active_pickup_pass;
  delete fallbackPayload.can_self_dismiss;
  delete fallbackPayload.uses_school_bus;
  delete fallbackPayload.subscription_tier;
  delete fallbackPayload.subscription_fee;
  delete fallbackPayload.subscription_paid;
  const fallback = await supabase
    .from("students")
    .insert(fallbackPayload)
    .select("*")
    .single();
  if (fallback.error) raise(fallback.error);
  return mapStudent(fallback.data as StudentRow);
}

function bulkStudentPayload(
  schoolId: string,
  input: BulkStudentInput,
): Record<string, unknown> {
  const pickupName = input.authorized_pickup_name?.trim() || "";
  const pickupPhone = input.authorized_pickup_phone
    ? normalizePhone(input.authorized_pickup_phone)
    : "";
  const now = new Date().toISOString();
  const usesSchoolBus = inferUsesSchoolBus(input);
  const subscription = subscriptionFromBus(usesSchoolBus);
  return {
    school_id: schoolId,
    full_name: input.full_name.trim(),
    class_section: input.class_section.trim(),
    bus_route: usesSchoolBus ? input.bus_route?.trim() || "Bus A" : null,
    parent_name: input.parent_name.trim(),
    parent_whatsapp: normalizePhone(input.parent_whatsapp),
    term_fee: subscription.subscription_fee,
    fee_balance: 0,
    uses_school_bus: subscription.uses_school_bus,
    subscription_tier: subscription.subscription_tier,
    subscription_fee: subscription.subscription_fee,
    subscription_paid: false,
    authorized_pickups: pickupName
      ? [{ name: pickupName, phone: pickupPhone }]
      : [],
    pickup_otp: generateOtp(),
    custody_status: CUSTODY.home,
    last_custody_holder: "Parent / Home",
    last_custody_at: now,
    last_custody_time: now,
    active_pickup_pass: null,
    can_self_dismiss: Boolean(input.can_self_dismiss),
  };
}

export async function addStudentsBulk(
  session: SessionPayload,
  inputs: BulkStudentInput[],
): Promise<Student[]> {
  const schoolId = session.schoolId?.trim();
  if (!schoolId) {
    throw new Error("Cannot save students without a school_id.");
  }
  if (inputs.length === 0) {
    throw new Error("Add at least one student to import.");
  }

  const payloads = inputs.map((input) => bulkStudentPayload(schoolId, input));
  const supabase = getSupabaseServer();
  const first = await supabase.from("students").insert(payloads).select("*");
  if (!first.error) {
    return ((first.data ?? []) as StudentRow[]).map(mapStudent);
  }
  if (!missingColumn(first.error.message)) raise(first.error);

  const retryPayloads = payloads.map((payload) => {
    const next = { ...payload };
    if (/last_custody_at/i.test(first.error.message)) delete next.last_custody_at;
    if (/last_custody_time/i.test(first.error.message)) delete next.last_custody_time;
    return next;
  });
  const retry = await supabase.from("students").insert(retryPayloads).select("*");
  if (!retry.error) {
    return ((retry.data ?? []) as StudentRow[]).map(mapStudent);
  }
  if (!missingColumn(retry.error.message)) raise(retry.error);

  const fallbackPayloads = retryPayloads.map((payload) => {
    const next = { ...payload };
    delete next.custody_status;
    delete next.last_custody_holder;
    delete next.last_custody_at;
    delete next.last_custody_time;
    delete next.active_pickup_pass;
    delete next.can_self_dismiss;
    delete next.uses_school_bus;
    delete next.subscription_tier;
    delete next.subscription_fee;
    delete next.subscription_paid;
    return next;
  });
  const fallback = await supabase.from("students").insert(fallbackPayloads).select("*");
  if (fallback.error) raise(fallback.error);
  return ((fallback.data ?? []) as StudentRow[]).map(mapStudent);
}

export async function updateStudentForSession(
  session: SessionPayload,
  id: string,
  patch: Record<string, unknown>,
): Promise<Student> {
  await getStudentForSession(session, id);
  const supabase = getSupabaseServer();
  const livePatch = withLiveCustodyColumns(patch);
  const { data, error } = await supabase
    .from("students")
    .update(livePatch)
    .eq("id", id)
    .eq("school_id", session.schoolId)
    .select("*")
    .single();
  if (!error) return mapStudent(data as StudentRow);
  if (!missingColumn(error.message)) raise(error);

  const retryPatch = { ...livePatch };
  if (/last_custody_at/i.test(error.message)) delete retryPatch.last_custody_at;
  if (/last_custody_time/i.test(error.message)) delete retryPatch.last_custody_time;
  const retry = await supabase
    .from("students")
    .update(retryPatch)
    .eq("id", id)
    .eq("school_id", session.schoolId)
    .select("*")
    .single();
  if (!retry.error) return mapStudent(retry.data as StudentRow);
  if (!missingColumn(retry.error.message)) raise(retry.error);

  const fallbackPatch = { ...retryPatch };
  delete fallbackPatch.custody_status;
  delete fallbackPatch.last_custody_holder;
  delete fallbackPatch.last_custody_at;
  delete fallbackPatch.last_custody_time;
  delete fallbackPatch.active_pickup_pass;
  delete fallbackPatch.can_self_dismiss;
  delete fallbackPatch.alert_channel_preference;
  delete fallbackPatch.uses_school_bus;
  delete fallbackPatch.subscription_tier;
  delete fallbackPatch.subscription_fee;
  delete fallbackPatch.subscription_paid;
  if (Object.keys(fallbackPatch).length === 0) {
    if ("alert_channel_preference" in patch) {
      throw new Error(
        "Run the latest schema.sql so parent alert preferences can be saved.",
      );
    }
    return getStudentForSession(session, id);
  }
  const fallback = await supabase
    .from("students")
    .update(fallbackPatch)
    .eq("id", id)
    .eq("school_id", session.schoolId)
    .select("*")
    .single();
  if (fallback.error) raise(fallback.error);
  return mapStudent(fallback.data as StudentRow);
}

async function selectScanLogs(
  session: SessionPayload,
  filter?: { studentId?: string; todayOnly?: boolean; since?: string },
): Promise<ScanLog[]> {
  const allowedIds =
    session.role === "parent" ? await parentStudentIds(session) : null;
  if (session.role === "parent" && allowedIds && allowedIds.length === 0) return [];
  if (filter?.studentId && allowedIds && !allowedIds.includes(filter.studentId)) {
    return [];
  }

  const supabase = getSupabaseServer();
  let query = supabase
    .from("scan_logs")
    .select("*, students(full_name)")
    .eq("school_id", session.schoolId)
    .order("created_at", { ascending: false });
  if (filter?.studentId) query = query.eq("student_id", filter.studentId);
  if (allowedIds) query = query.in("student_id", allowedIds);
  if (filter?.todayOnly) query = query.gte("created_at", startOfTodayISO());
  else if (filter?.since) query = query.gte("created_at", filter.since);
  const joined = await query;
  if (!joined.error) {
    return ((joined.data ?? []) as ScanRow[]).map(mapScan);
  }

  let fallback = supabase
    .from("scan_logs")
    .select("*")
    .eq("school_id", session.schoolId)
    .order("created_at", { ascending: false });
  if (filter?.studentId) fallback = fallback.eq("student_id", filter.studentId);
  if (allowedIds) fallback = fallback.in("student_id", allowedIds);
  if (filter?.todayOnly) fallback = fallback.gte("created_at", startOfTodayISO());
  else if (filter?.since) fallback = fallback.gte("created_at", filter.since);
  const plain = await fallback;
  if (plain.error) raise(plain.error);
  return ((plain.data ?? []) as ScanRow[]).map(mapScan);
}

async function selectCareLogs(
  session: SessionPayload,
  filter?: { studentId?: string; todayOnly?: boolean; since?: string },
): Promise<CareLog[]> {
  const allowedIds =
    session.role === "parent" ? await parentStudentIds(session) : null;
  if (session.role === "parent" && allowedIds && allowedIds.length === 0) return [];
  if (filter?.studentId && allowedIds && !allowedIds.includes(filter.studentId)) {
    return [];
  }

  const supabase = getSupabaseServer();
  let query = supabase
    .from("care_logs")
    .select("*, students(full_name)")
    .eq("school_id", session.schoolId)
    .order("created_at", { ascending: false });
  if (filter?.studentId) query = query.eq("student_id", filter.studentId);
  if (allowedIds) query = query.in("student_id", allowedIds);
  if (filter?.todayOnly) query = query.gte("created_at", startOfTodayISO());
  else if (filter?.since) query = query.gte("created_at", filter.since);
  const joined = await query;
  if (!joined.error) {
    return ((joined.data ?? []) as CareRow[]).map(mapCare);
  }

  let fallback = supabase
    .from("care_logs")
    .select("*")
    .eq("school_id", session.schoolId)
    .order("created_at", { ascending: false });
  if (filter?.studentId) fallback = fallback.eq("student_id", filter.studentId);
  if (allowedIds) fallback = fallback.in("student_id", allowedIds);
  if (filter?.todayOnly) fallback = fallback.gte("created_at", startOfTodayISO());
  else if (filter?.since) fallback = fallback.gte("created_at", filter.since);
  const plain = await fallback;
  if (plain.error) raise(plain.error);
  return ((plain.data ?? []) as CareRow[]).map(mapCare);
}

export async function listTodayScanLogs(session: SessionPayload): Promise<ScanLog[]> {
  return selectScanLogs(session, { todayOnly: true });
}

export async function listStudentScanLogs(
  session: SessionPayload,
  studentId: string,
  options?: { todayOnly?: boolean },
): Promise<ScanLog[]> {
  await getStudentForSession(session, studentId);
  const logs = await selectScanLogs(session, {
    studentId,
    todayOnly: options?.todayOnly ?? true,
  });
  return logs.slice().sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function addScanLog(
  session: SessionPayload,
  input: {
    student_id: string;
    action: ScanAction;
    picked_up_by?: string | null;
  },
): Promise<ScanLog> {
  await getStudentForSession(session, input.student_id);
  const supabase = getSupabaseServer();
  const payload = {
    school_id: session.schoolId,
    student_id: input.student_id,
    event_type: input.action,
    picked_up_by: input.picked_up_by ?? null,
    alert_status: "In-App Alert",
  };
  const { data, error } = await supabase
    .from("scan_logs")
    .insert(payload)
    .select("*, students(full_name)")
    .single();
  let log: ScanLog;
  if (error) {
    const fallback = await supabase.from("scan_logs").insert(payload).select("*").single();
    if (fallback.error) raise(fallback.error);
    log = mapScan(fallback.data as ScanRow);
  } else {
    log = mapScan(data as ScanRow);
  }

  try {
    const student = await getStudentForSession(session, input.student_id);
    const notified = await dispatchParentAlert({
      schoolId: String(session.schoolId),
      student,
      message: `${student.full_name} custody update`,
      scanLogId: log.id,
    });
    return { ...log, alert_status: notified.alertStatus };
  } catch {
    return log;
  }
}

function staffName(session: SessionPayload, fallback: string): string {
  return session.fullName?.trim() || fallback;
}

function resolveCustodyTransfer(
  session: SessionPayload,
  student: Student,
  input: {
    action: ScanAction;
    status: string;
    holder: string;
  },
): { action: ScanAction; status: string; holder: string } {
  const role = toAppRole(session.role);
  const driverName = staffName(session, "School Bus Driver");
  const entranceHolder = staffCustodyHolder(
    staffName(session, role === "teacher" ? "Class Teacher" : "Gate Security"),
    role === "admin" ? "admin" : role,
  );
  const teacherHolder = staffName(session, "Class Teacher");

  const deny = (message: string): never => {
    throw new Error(message);
  };

  switch (input.action) {
    case "morning_bus_pickup":
    case "bus_boarding": {
      if (role !== "driver" && role !== "admin") {
        deny("Only the bus driver can scan a student onto the morning bus.");
      }
      return {
        action: "morning_bus_pickup",
        status: CUSTODY.busMorning,
        holder: driverName,
      };
    }
    case "afternoon_bus_boarding": {
      if (role !== "driver" && role !== "admin") {
        deny("Only the bus driver can scan a student onto the afternoon bus.");
      }
      return {
        action: input.action,
        status: CUSTODY.busAfternoon,
        holder: driverName,
      };
    }
    case "home_dropoff": {
      if (role !== "driver" && role !== "admin") {
        deny("Only the bus driver can sign a student off at home.");
      }
      if (!isOnAfternoonBus(student.custody_status)) {
        deny("Home drop-off is only available on the afternoon return trip.");
      }
      return {
        action: input.action,
        status: CUSTODY.droppedHome,
        holder: driverName,
      };
    }
    case "bus_gate_handover":
    case "entrance_handover": {
      if (role === "driver") {
        deny(
          "School entrance staff must scan this student off the bus. Drivers cannot clear the morning roster.",
        );
      }
      if (role !== "gate" && role !== "teacher" && role !== "admin") {
        deny("Only gate security or a teacher can receive students at the school entrance.");
      }
      if (!isOnMorningBus(student.custody_status) && input.action === "entrance_handover") {
        deny("This student is not currently in transit on the school bus.");
      }
      return {
        action: "entrance_handover",
        status: CUSTODY.entrance,
        holder: entranceHolder,
      };
    }
    case "walkin_checkin":
    case "morning_checkin": {
      if (role !== "gate" && role !== "teacher" && role !== "admin") {
        deny("Only gate security or a teacher can receive students at the school entrance.");
      }
      if (!canReceiveAtEntrance(student) && !isOnMorningBus(student.custody_status)) {
        deny("This student has already been received at school.");
      }
      if (isOnMorningBus(student.custody_status)) {
        return {
          action: "entrance_handover",
          status: CUSTODY.entrance,
          holder: entranceHolder,
        };
      }
      return {
        action: "morning_checkin",
        status: CUSTODY.entrance,
        holder: entranceHolder,
      };
    }
    case "class_received": {
      if (role !== "teacher" && role !== "admin") {
        deny("Only the class teacher can accept a student into class.");
      }
      if (!isAtEntrance(student.custody_status) && !isInClass(student.custody_status)) {
        deny("Receive this student at the school entrance before class handover.");
      }
      return {
        action: input.action,
        status: CUSTODY.inClass,
        holder: teacherHolder,
      };
    }
    case "afternoon_pickup": {
      if (role !== "gate" && role !== "teacher" && role !== "admin") {
        deny("Only gate security can release a student for pickup.");
      }
      return {
        action: input.action,
        status: input.status,
        holder: input.holder,
      };
    }
    default:
      return {
        action: input.action,
        status: input.status,
        holder: input.holder || ROLE_LABELS[role as AppRole] || "School staff",
      };
  }
}

async function stopBusIfRouteEmpty(
  session: SessionPayload,
  routeName: string | null | undefined,
): Promise<boolean> {
  const route = routeName?.trim();
  if (!route) return false;
  const students = await listStudentsForSession(session);
  const stillOnBoard = students.filter(
    (student) =>
      student.bus_route?.trim().toLowerCase() === route.toLowerCase() &&
      (student.custody_status === CUSTODY.busMorning ||
        student.custody_status === CUSTODY.busAfternoon),
  );
  if (stillOnBoard.length > 0) return false;
  await stopBusTrip(session, route);
  return true;
}

export async function transferCustody(
  session: SessionPayload,
  input: {
    student_id: string;
    action: ScanAction;
    status: string;
    holder: string;
  },
): Promise<{ student: Student; log: ScanLog; gpsStopped: boolean }> {
  const before = await getStudentForSession(session, input.student_id);
  const resolved = resolveCustodyTransfer(session, before, input);
  const log = await addScanLog(session, {
    student_id: input.student_id,
    action: resolved.action,
    picked_up_by: resolved.holder,
  });
  const student = await updateStudentForSession(session, input.student_id, {
    custody_status: resolved.status,
    last_custody_holder: resolved.holder,
    last_custody_at: log.created_at,
    last_custody_time: log.created_at,
  });
  const leftTheBus =
    (isOnMorningBus(before.custody_status) && resolved.status === CUSTODY.entrance) ||
    (isOnAfternoonBus(before.custody_status) && resolved.status === CUSTODY.droppedHome);
  const gpsStopped = leftTheBus
    ? await stopBusIfRouteEmpty(session, before.bus_route)
    : false;
  return {
    student: {
      ...student,
      custody_status: resolved.status,
      last_custody_holder: resolved.holder,
      last_custody_at: log.created_at,
    },
    log,
    gpsStopped,
  };
}

export async function listTodayCareLogs(session: SessionPayload): Promise<CareLog[]> {
  return selectCareLogs(session, { todayOnly: true });
}

export async function listStudentCareLogs(
  session: SessionPayload,
  studentId: string,
  options?: { todayOnly?: boolean },
): Promise<CareLog[]> {
  await getStudentForSession(session, studentId);
  const logs = await selectCareLogs(session, {
    studentId,
    todayOnly: options?.todayOnly ?? true,
  });
  return logs.slice().sort((a, b) => a.created_at.localeCompare(b.created_at));
}

function carePayload(session: SessionPayload, input: CareLogInput) {
  const notes = [
    input.action,
    input.temperature != null ? `${input.temperature.toFixed(1)}°C` : null,
    input.note?.trim() || null,
  ]
    .filter(Boolean)
    .join(" · ");

  return {
    school_id: session.schoolId,
    student_id: input.student_id,
    category: input.category,
    status: input.urgent ? "urgent" : "logged",
    notes,
    logged_by: input.logged_by || session.fullName || "Class Teacher",
    alert_status: "In-App Alert",
  };
}

function withoutAlertStatus<T extends { alert_status?: string }>(
  payloads: T[],
): Array<Omit<T, "alert_status">> {
  return payloads.map((payload) => {
    const next = { ...payload };
    delete next.alert_status;
    return next;
  });
}

export async function addCareLogs(
  session: SessionPayload,
  inputs: CareLogInput[],
): Promise<CareLog[]> {
  if (inputs.length === 0) return [];
  for (const input of inputs) {
    await getStudentForSession(session, input.student_id);
  }
  const payloads = inputs.map((input) => carePayload(session, input));
  const supabase = getSupabaseServer();
  const { data, error } = await supabase
    .from("care_logs")
    .insert(payloads)
    .select("*, students(full_name)");
  if (!error) {
    const logs = ((data ?? []) as CareRow[]).map(mapCare);
    await notifyCareLogs(session, logs);
    return logs;
  }

  const insertPayloads = missingColumn(error.message)
    ? withoutAlertStatus(payloads)
    : payloads;
  const fallback = await supabase.from("care_logs").insert(insertPayloads).select("*");
  if (fallback.error) raise(fallback.error);
  const logs = ((fallback.data ?? []) as CareRow[]).map(mapCare);
  await notifyCareLogs(session, logs);
  return logs;
}

async function notifyCareLogs(session: SessionPayload, logs: CareLog[]): Promise<void> {
  for (const log of logs) {
    try {
      const student = await getStudentForSession(session, log.student_id);
      await dispatchParentAlert({
        schoolId: String(session.schoolId),
        student,
        message: `${student.full_name} care update`,
      });
    } catch {
      // In-app polling still delivers the care log if notify bookkeeping fails.
    }
  }
}

export async function generatePickupOtp(
  session: SessionPayload,
  studentId: string,
): Promise<string> {
  const otp = generateOtp();
  await updateStudentForSession(session, studentId, { pickup_otp: otp });
  return otp;
}

export async function verifyPickupOtp(
  session: SessionPayload,
  studentId: string,
  otp: string,
): Promise<boolean> {
  const student = await getStudentForSession(session, studentId);
  const value = otp.trim();
  if (student.pickup_otp && student.pickup_otp === value) return true;
  const pass = student.active_pickup_pass;
  return Boolean(
    pass && pass.valid_on === todayISODate() && pass.pin === value,
  );
}

export async function createPickupPass(
  session: SessionPayload,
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
  await updateStudentForSession(session, studentId, {
    active_pickup_pass: pass,
    pickup_otp: pass.pin,
  });
  return pass;
}

export async function setStudentBusTier(
  session: SessionPayload,
  studentId: string,
  usesSchoolBus: boolean,
  busRoute?: string | null,
): Promise<Student> {
  const current = await getStudentForSession(session, studentId);
  const subscription = subscriptionFromBus(usesSchoolBus);
  return updateStudentForSession(session, studentId, {
    uses_school_bus: subscription.uses_school_bus,
    subscription_tier: subscription.subscription_tier,
    subscription_fee: subscription.subscription_fee,
    term_fee: subscription.subscription_fee,
    bus_route: usesSchoolBus
      ? busRoute?.trim() || current.bus_route?.trim() || "Bus A"
      : null,
  });
}

export async function setSelfDismiss(
  session: SessionPayload,
  studentId: string,
  canSelfDismiss: boolean,
): Promise<Student> {
  return updateStudentForSession(session, studentId, {
    can_self_dismiss: canSelfDismiss,
  });
}

export async function listParentNotifications(
  session: SessionPayload,
): Promise<{
  notifications: ParentNotification[];
  alert_channel_preference: AlertChannelPreference;
  children: Array<{
    id: string;
    full_name: string;
    alert_channel_preference: AlertChannelPreference;
  }>;
}> {
  const students = await listStudentsForSession(session);
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const [scanLogs, careLogs] = await Promise.all([
    selectScanLogs(session, { since }),
    selectCareLogs(session, { since }),
  ]);
  const byId = new Map(students.map((student) => [student.id, student]));
  const notifications = [
    ...scanLogs.flatMap((log) => {
      const student = byId.get(log.student_id);
      return student ? [notificationFromScan(log, student)] : [];
    }),
    ...careLogs.flatMap((log) => {
      const student = byId.get(log.student_id);
      return student ? [notificationFromCare(log, student)] : [];
    }),
  ].sort((a, b) => b.created_at.localeCompare(a.created_at));

  const children = students.map((student) => ({
    id: student.id,
    full_name: student.full_name,
    alert_channel_preference: normalizeAlertChannelPreference(
      student.alert_channel_preference,
    ),
  }));
  const alert_channel_preference =
    children[0]?.alert_channel_preference ?? "in_app_and_sms";

  return { notifications, alert_channel_preference, children };
}

export async function setParentAlertChannelPreference(
  session: SessionPayload,
  preference: AlertChannelPreference,
  studentId?: string,
): Promise<Student[]> {
  const students = await listStudentsForSession(session);
  const targets = studentId
    ? students.filter((student) => student.id === studentId)
    : students;
  if (targets.length === 0) {
    throw new Error("That student is not available for this school account.");
  }
  const next = normalizeAlertChannelPreference(preference);
  const updated: Student[] = [];
  for (const student of targets) {
    updated.push(
      await updateStudentForSession(session, student.id, {
        alert_channel_preference: next,
      }),
    );
  }
  return updated;
}

export async function listStaff(session: SessionPayload): Promise<StaffAccount[]> {
  const supabase = getSupabaseServer();
  const { data, error } = await supabase
    .from("staff_accounts")
    .select("*")
    .eq("school_id", session.schoolId)
    .order("full_name");
  if (error) raise(error);
  return ((data ?? []) as StaffRow[]).map(mapStaff);
}

export async function addStaff(
  session: SessionPayload,
  input: NewStaffInput,
): Promise<StaffAccount> {
  const contact =
    input.email?.trim().toLowerCase() ||
    (input.phone ? normalizePhone(input.phone) : "");
  if (!contact) {
    throw new Error("Enter a staff email or phone number.");
  }
  const supabase = getSupabaseServer();
  const { data, error } = await supabase
    .from("staff_accounts")
    .insert({
      school_id: session.schoolId,
      full_name: input.full_name.trim(),
      phone_or_email: contact,
      access_pin: input.pin.trim(),
      role: toDbRole(input.role),
      assigned_route_or_class: input.bus_route?.trim() || null,
    })
    .select("*")
    .single();
  if (error) raise(error);
  return mapStaff(data as StaffRow);
}

export async function deleteStaff(session: SessionPayload, id: string): Promise<void> {
  const supabase = getSupabaseServer();
  const { error } = await supabase
    .from("staff_accounts")
    .delete()
    .eq("id", id)
    .eq("school_id", session.schoolId);
  if (error) raise(error);
}

async function loadSchoolProfileFromSchools(
  schoolId?: string | null,
): Promise<SchoolProfile | null> {
  const supabase = getSupabaseServer();
  let query = supabase
    .from("schools")
    .select("id, name, address, log_retention_days");
  if (schoolId) query = query.eq("id", schoolId);
  const { data, error } = await query.maybeSingle();
  if (error) {
    if (missingRelation(error.message) || missingColumn(error.message)) return null;
    throw new Error(friendlyError(error));
  }
  if (!data) return null;
  return normalizeSchoolProfile({
    school_name: String(data.name ?? DEFAULT_SCHOOL_PROFILE.school_name),
    neighborhood: String(data.address ?? ""),
    log_retention_days: normalizeRetentionDays(data.log_retention_days),
  });
}

export async function loadSchoolProfile(
  session?: SessionPayload | null,
): Promise<SchoolProfile> {
  try {
    const fromSchools = await loadSchoolProfileFromSchools(session?.schoolId);
    if (fromSchools) return fromSchools;

    const supabase = getSupabaseServer();
    let query = supabase
      .from("school_profile")
      .select("school_name, neighborhood, log_retention_days, school_id, id");
    if (session?.schoolId) {
      query = query.eq("school_id", session.schoolId);
    }
    const { data, error } = await query.maybeSingle();
    if (error) {
      if (missingColumn(error.message)) {
        let fallbackQuery = supabase
          .from("school_profile")
          .select("school_name, neighborhood, school_id, id");
        if (session?.schoolId) {
          fallbackQuery = fallbackQuery.eq("school_id", session.schoolId);
        }
        const fallback = await fallbackQuery.maybeSingle();
        if (fallback.error) {
          if (missingRelation(fallback.error.message) || missingColumn(fallback.error.message)) {
            return { ...DEFAULT_SCHOOL_PROFILE };
          }
          throw new Error(friendlyError(fallback.error));
        }
        if (!fallback.data) return { ...DEFAULT_SCHOOL_PROFILE };
        return normalizeSchoolProfile({
          school_name: String(fallback.data.school_name ?? DEFAULT_SCHOOL_PROFILE.school_name),
          neighborhood: String(fallback.data.neighborhood ?? ""),
        });
      }
      if (missingRelation(error.message)) {
        return { ...DEFAULT_SCHOOL_PROFILE };
      }
      throw new Error(friendlyError(error));
    }
    if (!data) return { ...DEFAULT_SCHOOL_PROFILE };
    return normalizeSchoolProfile({
      school_name: String(data.school_name ?? DEFAULT_SCHOOL_PROFILE.school_name),
      neighborhood: String(data.neighborhood ?? ""),
      log_retention_days: normalizeRetentionDays(
        (data as { log_retention_days?: unknown }).log_retention_days,
      ),
    });
  } catch {
    return { ...DEFAULT_SCHOOL_PROFILE };
  }
}

export async function saveSchoolProfile(
  session: SessionPayload,
  input: Partial<SchoolProfile>,
): Promise<SchoolProfile> {
  const current = await loadSchoolProfile(session);
  const next = normalizeSchoolProfile({ ...current, ...input });
  const supabase = getSupabaseServer();
  const schoolsUpdate = await supabase
    .from("schools")
    .update({
      name: next.school_name,
      address: next.neighborhood,
      log_retention_days: next.log_retention_days,
    })
    .eq("id", session.schoolId);
  if (!schoolsUpdate.error) return next;
  if (
    !missingRelation(schoolsUpdate.error.message) &&
    !missingColumn(schoolsUpdate.error.message)
  ) {
    throw new Error(friendlyError(schoolsUpdate.error));
  }

  const payload = {
    id: session.schoolId,
    school_id: session.schoolId,
    school_name: next.school_name,
    neighborhood: next.neighborhood,
    log_retention_days: next.log_retention_days,
    updated_at: new Date().toISOString(),
  };
  const { error } = await supabase.from("school_profile").upsert(payload);
  if (error && missingColumn(error.message)) {
    const retry = await supabase.from("school_profile").upsert({
      id: session.schoolId,
      school_id: session.schoolId,
      school_name: next.school_name,
      neighborhood: next.neighborhood,
      updated_at: new Date().toISOString(),
    });
    if (retry.error) {
      throw new Error(
        "Could not save the school profile or log retention policy. Run the latest schema.sql.",
      );
    }
    return next;
  }
  if (error) {
    throw new Error(
      "Could not save the school profile or log retention policy. Run the latest schema.sql.",
    );
  }
  return next;
}

async function findTripByRoute(
  session: SessionPayload,
  routeName: string,
): Promise<BusTrip | null> {
  const supabase = getSupabaseServer();
  const { data, error } = await supabase
    .from("bus_trips")
    .select("*")
    .eq("school_id", session.schoolId)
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

export async function getBusTripForRoute(
  session: SessionPayload,
  routeName: string | null | undefined,
): Promise<BusTrip | null> {
  const route = routeName?.trim();
  if (!route) return null;
  if (session.role === "parent") {
    const children = await listStudentsForSession(session);
    const allowed = children.some(
      (child) => child.bus_route?.trim().toLowerCase() === route.toLowerCase(),
    );
    if (!allowed) return null;
  }
  return findTripByRoute(session, route);
}

export async function startBusTrip(
  session: SessionPayload,
  input: { route_name: string; driver_name: string },
): Promise<BusTrip | null> {
  const supabase = getSupabaseServer();
  const existing = await findTripByRoute(session, input.route_name);
  const payload = {
    school_id: session.schoolId,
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
      .eq("school_id", session.schoolId)
      .select("*")
      .single();
    if (error) raise(error);
    return mapBusTrip(data as BusTripRow);
  }
  const { data, error } = await supabase
    .from("bus_trips")
    .insert(payload)
    .select("*")
    .single();
  if (error) raise(error);
  return mapBusTrip(data as BusTripRow);
}

export async function updateBusTripLocation(
  session: SessionPayload,
  input: {
    route_name: string;
    driver_name: string;
    latitude: number;
    longitude: number;
    speed_kmh: number;
  },
): Promise<void> {
  const supabase = getSupabaseServer();
  const existing = await findTripByRoute(session, input.route_name);
  const payload = {
    school_id: session.schoolId,
    route_name: input.route_name,
    driver_name: input.driver_name,
    is_active: true,
    latitude: input.latitude,
    longitude: input.longitude,
    speed_kmh: input.speed_kmh,
    last_updated: new Date().toISOString(),
  };
  if (existing) {
    const { error } = await supabase
      .from("bus_trips")
      .update(payload)
      .eq("id", existing.id)
      .eq("school_id", session.schoolId);
    if (error) raise(error);
    await recordBusGpsLog(session, input);
    return;
  }
  const { error } = await supabase.from("bus_trips").insert(payload);
  if (error) raise(error);
  await recordBusGpsLog(session, input);
}

async function recordBusGpsLog(
  session: SessionPayload,
  input: {
    route_name: string;
    driver_name: string;
    latitude: number;
    longitude: number;
    speed_kmh: number;
  },
): Promise<void> {
  try {
    const supabase = getSupabaseServer();
    const { error } = await supabase.from("bus_gps_logs").insert({
      school_id: session.schoolId,
      route_name: input.route_name,
      driver_name: input.driver_name,
      latitude: input.latitude,
      longitude: input.longitude,
      speed_kmh: input.speed_kmh,
    });
    if (error && !missingRelation(error.message) && !missingColumn(error.message)) {
      console.error("[ParentEase] Could not store bus GPS history.", error.message);
    }
  } catch {
    // Live tracking still works if GPS history is not available yet.
  }
}

export async function stopBusTrip(
  session: SessionPayload,
  routeName: string,
): Promise<void> {
  const existing = await findTripByRoute(session, routeName);
  if (!existing) return;
  const supabase = getSupabaseServer();
  const { error } = await supabase
    .from("bus_trips")
    .update({
      is_active: false,
      latitude: null,
      longitude: null,
      speed_kmh: null,
      last_updated: new Date().toISOString(),
    })
    .eq("id", existing.id)
    .eq("school_id", session.schoolId);
  if (error) raise(error);
}

function schemaUpdateNeeded(message: string): boolean {
  return missingColumn(message) || /parent_acknowledged|acknowledged_at|alert_status/i.test(message);
}

export async function acknowledgeParentUpdate(
  session: SessionPayload,
  input: { source: "scan" | "care"; logId: string },
): Promise<{
  source: "scan" | "care";
  log_id: string;
  parent_acknowledged: true;
  acknowledged_at: string;
}> {
  const table = input.source === "scan" ? "scan_logs" : "care_logs";
  const supabase = getSupabaseServer();
  const { data, error } = await supabase
    .from(table)
    .select("*")
    .eq("id", input.logId)
    .eq("school_id", session.schoolId)
    .maybeSingle();
  if (error) {
    if (schemaUpdateNeeded(error.message)) {
      throw new ApiError("Run the latest schema.sql in Supabase to enable parent acknowledgements.", 503);
    }
    raise(error);
  }
  if (!data) {
    throw new Error("That school update is no longer available.");
  }

  const row = data as {
    id: string;
    student_id: string;
    parent_acknowledged?: boolean | null;
    acknowledged_at?: string | null;
  };
  await getStudentForSession(session, String(row.student_id));

  if (row.parent_acknowledged && row.acknowledged_at) {
    return {
      source: input.source,
      log_id: String(row.id),
      parent_acknowledged: true,
      acknowledged_at: String(row.acknowledged_at),
    };
  }

  const acknowledgedAt = new Date().toISOString();
  const updated = await supabase
    .from(table)
    .update({
      parent_acknowledged: true,
      acknowledged_at: acknowledgedAt,
    })
    .eq("id", input.logId)
    .eq("school_id", session.schoolId)
    .select("id, parent_acknowledged, acknowledged_at")
    .maybeSingle();
  if (updated.error) {
    if (schemaUpdateNeeded(updated.error.message)) {
      throw new ApiError("Run the latest schema.sql in Supabase to enable parent acknowledgements.", 503);
    }
    raise(updated.error);
  }

  return {
    source: input.source,
    log_id: input.logId,
    parent_acknowledged: true,
    acknowledged_at: String(
      (updated.data as { acknowledged_at?: string | null } | null)?.acknowledged_at ||
        acknowledgedAt,
    ),
  };
}

async function markLogWhatsAppSent(
  session: SessionPayload,
  table: "scan_logs" | "care_logs",
  logId: string,
): Promise<void> {
  const supabase = getSupabaseServer();
  const { data, error } = await supabase
    .from(table)
    .select("id, student_id, alert_status")
    .eq("id", logId)
    .eq("school_id", session.schoolId)
    .maybeSingle();
  if (error) {
    if (schemaUpdateNeeded(error.message) && table === "care_logs") return;
    raise(error);
  }
  if (!data) return;
  const row = data as { student_id: string; alert_status?: string | null };
  await getStudentForSession(session, String(row.student_id));
  const nextStatus = whatsappAlertStatus(row.alert_status);
  const updated = await supabase
    .from(table)
    .update({ alert_status: nextStatus })
    .eq("id", logId)
    .eq("school_id", session.schoolId);
  if (updated.error && !(schemaUpdateNeeded(updated.error.message) && table === "care_logs")) {
    raise(updated.error);
  }
}

export async function markWhatsAppSent(
  session: SessionPayload,
  input: {
    scanLogId?: string;
    careLogId?: string;
    careLogIds?: string[];
  },
): Promise<void> {
  const careIds = [
    ...(input.careLogId ? [input.careLogId] : []),
    ...(input.careLogIds ?? []),
  ].filter(Boolean);
  if (input.scanLogId) {
    await markLogWhatsAppSent(session, "scan_logs", input.scanLogId);
  }
  for (const careId of careIds) {
    await markLogWhatsAppSent(session, "care_logs", careId);
  }
}

export async function loadDesk(session: SessionPayload) {
  const [students, scanLogs, careLogs, staff, schoolProfile] = await Promise.all([
    listStudentsForSession(session),
    listTodayScanLogs(session),
    listTodayCareLogs(session),
    session.role === "admin" ? listStaff(session) : Promise.resolve([] as StaffAccount[]),
    loadSchoolProfile(session),
  ]);
  return {
    students: applyDerivedCustody(students, scanLogs),
    scanLogs,
    careLogs,
    staff,
    schoolProfile,
  };
}
