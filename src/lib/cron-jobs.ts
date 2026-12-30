import "server-only";

import { CUSTODY } from "./constants";
import { isOnMorningBus, isPickedUp } from "./custody";
import { friendlyError } from "./errors";
import {
  mapBusTrip,
  mapCare,
  mapScan,
  mapStudent,
  missingColumn,
  missingRelation,
  type BusTripRow,
  type CareRow,
  type ScanRow,
  type StudentRow,
} from "./mappers";
import { dispatchParentAlert } from "./parent-notify";
import { loadSchoolProfile } from "./server-db";
import { writeSchoolProfile } from "./school-profile";
import { getSupabaseServer } from "./supabaseServer";
import type { CareLog, ScanLog, Student } from "./types";
import { endOfDayDigestMessage } from "./whatsapp";

export const CRON_JOBS = [
  {
    id: "bus-sweep",
    path: "/api/cron/bus-sweep",
    schedule: "30 7 * * 1-5",
    localTime: "08:30 WAT, Monday–Friday",
    title: "Morning bus sweep",
    copy: "Flags students still marked on the morning bus and stops empty live trips.",
  },
  {
    id: "daily-digests",
    path: "/api/cron/daily-digests",
    schedule: "0 14 * * 1-5",
    localTime: "15:00 WAT, Monday–Friday",
    title: "Daily parent digests",
    copy: "Compiles each child’s day into the parent digest timeline.",
  },
  {
    id: "midnight-reset",
    path: "/api/cron/midnight-reset",
    schedule: "59 22 * * *",
    localTime: "23:59 WAT, daily",
    title: "Midnight custody reset",
    copy: "Clears pickup passes, stops leftover bus GPS, returns the desk to At Home, and purges scan, care, and GPS logs older than the school retention window.",
  },
] as const;

export type CronJobId = (typeof CRON_JOBS)[number]["id"];

export type CronSchoolResult = {
  schoolId: string;
  [key: string]: unknown;
};

export type CronJobResult = {
  job: CronJobId;
  ranAt: string;
  timezone: "Africa/Lagos";
  schools: number;
  results: CronSchoolResult[];
};

function raise(error: { message: string } | null): never {
  throw new Error(friendlyError(error ?? new Error("Unknown database error")));
}

export function isCronJobId(value: string): value is CronJobId {
  return CRON_JOBS.some((job) => job.id === value);
}

export function lagosDateISO(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function startOfLagosDayISO(date = new Date()): string {
  return new Date(`${lagosDateISO(date)}T00:00:00+01:00`).toISOString();
}

async function listSchoolIds(schoolId?: string): Promise<string[]> {
  if (schoolId?.trim()) return [schoolId.trim()];

  const supabase = getSupabaseServer();
  const ids = new Set<string>();
  for (const table of ["students", "staff_accounts", "bus_trips"] as const) {
    const { data, error } = await supabase.from(table).select("school_id");
    if (error) {
      if (missingRelation(error.message) || missingColumn(error.message)) continue;
      raise(error);
    }
    for (const row of data ?? []) {
      const id = String((row as { school_id?: string | null }).school_id ?? "").trim();
      if (id) ids.add(id);
    }
  }
  return Array.from(ids);
}

async function listSchoolStudents(schoolId: string): Promise<Student[]> {
  const supabase = getSupabaseServer();
  const { data, error } = await supabase
    .from("students")
    .select("*")
    .eq("school_id", schoolId)
    .order("full_name");
  if (error) raise(error);
  return ((data ?? []) as StudentRow[]).map(mapStudent);
}

async function listTodayScans(schoolId: string): Promise<ScanLog[]> {
  const supabase = getSupabaseServer();
  const since = startOfLagosDayISO();
  const joined = await supabase
    .from("scan_logs")
    .select("*, students(full_name)")
    .eq("school_id", schoolId)
    .gte("created_at", since)
    .order("created_at", { ascending: true });
  if (!joined.error) return ((joined.data ?? []) as ScanRow[]).map(mapScan);

  const plain = await supabase
    .from("scan_logs")
    .select("*")
    .eq("school_id", schoolId)
    .gte("created_at", since)
    .order("created_at", { ascending: true });
  if (plain.error) raise(plain.error);
  return ((plain.data ?? []) as ScanRow[]).map(mapScan);
}

async function listTodayCare(schoolId: string): Promise<CareLog[]> {
  const supabase = getSupabaseServer();
  const since = startOfLagosDayISO();
  const joined = await supabase
    .from("care_logs")
    .select("*, students(full_name)")
    .eq("school_id", schoolId)
    .gte("created_at", since)
    .order("created_at", { ascending: true });
  if (!joined.error) return ((joined.data ?? []) as CareRow[]).map(mapCare);

  const plain = await supabase
    .from("care_logs")
    .select("*")
    .eq("school_id", schoolId)
    .gte("created_at", since)
    .order("created_at", { ascending: true });
  if (plain.error) raise(plain.error);
  return ((plain.data ?? []) as CareRow[]).map(mapCare);
}

async function insertCareLogs(
  schoolId: string,
  rows: Array<{
    student_id: string;
    category: CareLog["category"];
    status: string;
    notes: string;
    logged_by: string;
  }>,
): Promise<number> {
  if (rows.length === 0) return 0;
  const supabase = getSupabaseServer();
  const payloads = rows.map((row) => ({ ...row, school_id: schoolId }));
  const { error } = await supabase.from("care_logs").insert(payloads);
  if (error) raise(error);
  const students = await listSchoolStudents(schoolId);
  const byId = new Map(students.map((student) => [student.id, student]));
  for (const row of rows) {
    const student = byId.get(row.student_id);
    if (!student) continue;
    try {
      await dispatchParentAlert({
        schoolId,
        student,
        message: row.notes,
      });
    } catch {
      // Cron still records the care log if notify bookkeeping fails.
    }
  }
  return payloads.length;
}

async function stopSchoolTrips(
  schoolId: string,
  routeNames?: string[],
): Promise<number> {
  const supabase = getSupabaseServer();
  const { data, error } = await supabase
    .from("bus_trips")
    .select("*")
    .eq("school_id", schoolId)
    .eq("is_active", true);
  if (error) {
    if (missingRelation(error.message) || missingColumn(error.message)) return 0;
    raise(error);
  }
  const trips = ((data ?? []) as BusTripRow[]).map(mapBusTrip);
  const wanted = routeNames
    ? new Set(routeNames.map((name) => name.trim().toLowerCase()).filter(Boolean))
    : null;
  const targets = trips.filter((trip) => {
    if (!wanted) return true;
    return wanted.has((trip.route_name ?? "").trim().toLowerCase());
  });
  if (targets.length === 0) return 0;

  const now = new Date().toISOString();
  const { error: updateError } = await supabase
    .from("bus_trips")
    .update({
      is_active: false,
      latitude: null,
      longitude: null,
      speed_kmh: null,
      last_updated: now,
    })
    .eq("school_id", schoolId)
    .in(
      "id",
      targets.map((trip) => trip.id),
    );
  if (updateError) raise(updateError);
  return targets.length;
}

async function runBusSweepForSchool(schoolId: string): Promise<CronSchoolResult> {
  const [students, careLogs] = await Promise.all([
    listSchoolStudents(schoolId),
    listTodayCare(schoolId),
  ]);
  const leftover = students.filter((student) => isOnMorningBus(student.custody_status));
  const alreadyFlagged = new Set(
    careLogs
      .filter((log) => log.action.toLowerCase().includes("bus sweep:"))
      .map((log) => log.student_id),
  );
  const toFlag = leftover.filter((student) => !alreadyFlagged.has(student.id));
  const flagged = await insertCareLogs(
    schoolId,
    toFlag.map((student) => ({
      student_id: student.id,
      category: "welfare",
      status: "urgent",
      notes: `Bus sweep: ${student.full_name} is still marked in transit on the morning bus.`,
      logged_by: "ParentEase Cron",
    })),
  );

  const leftoverRoutes = new Set(
    leftover
      .map((student) => student.bus_route?.trim().toLowerCase())
      .filter((route): route is string => Boolean(route)),
  );
  const supabase = getSupabaseServer();
  const { data, error } = await supabase
    .from("bus_trips")
    .select("*")
    .eq("school_id", schoolId)
    .eq("is_active", true);
  if (error && !missingRelation(error.message) && !missingColumn(error.message)) {
    raise(error);
  }
  const activeTrips = ((data ?? []) as BusTripRow[]).map(mapBusTrip);
  const emptyRoutes = activeTrips
    .map((trip) => trip.route_name?.trim() || "")
    .filter((route) => route && !leftoverRoutes.has(route.toLowerCase()));
  const stoppedTrips = await stopSchoolTrips(schoolId, emptyRoutes);

  return {
    schoolId,
    leftoverStudents: leftover.map((student) => student.full_name),
    flagged,
    stoppedTrips,
  };
}

async function runDailyDigestsForSchool(schoolId: string): Promise<CronSchoolResult> {
  const profile = await loadSchoolProfile({
    role: "admin",
    schoolId,
  });
  writeSchoolProfile(profile);

  const [students, scans, careLogs] = await Promise.all([
    listSchoolStudents(schoolId),
    listTodayScans(schoolId),
    listTodayCare(schoolId),
  ]);
  const alreadySent = new Set(
    careLogs
      .filter((log) => log.category === "digest")
      .map((log) => log.student_id),
  );
  const pending = students.filter((student) => !alreadySent.has(student.id));
  for (const student of pending) {
    const studentScans = scans.filter((log) => log.student_id === student.id);
    const studentCare = careLogs.filter((log) => log.student_id === student.id);
    endOfDayDigestMessage(student, studentCare, studentScans);
  }

  const written = await insertCareLogs(
    schoolId,
    pending.map((student) => ({
      student_id: student.id,
      category: "digest",
      status: "logged",
      notes: "Daily care digest compiled",
      logged_by: "ParentEase Cron",
    })),
  );

  return {
    schoolId,
    students: students.length,
    compiled: written,
    skipped: alreadySent.size,
  };
}

async function runMidnightResetForSchool(schoolId: string): Promise<CronSchoolResult> {
  const students = await listSchoolStudents(schoolId);
  const unresolved = students
    .filter((student) => {
      const status = student.custody_status || CUSTODY.home;
      return status !== CUSTODY.home && !isPickedUp(status);
    })
    .map((student) => ({
      name: student.full_name,
      status: student.custody_status,
    }));

  const now = new Date().toISOString();
  const supabase = getSupabaseServer();
  const patch = {
    custody_status: CUSTODY.home,
    last_custody_holder: "Parent / Home",
    last_custody_at: now,
    last_custody_time: now,
    pickup_otp: null,
    active_pickup_pass: null,
  };
  const first = await supabase.from("students").update(patch).eq("school_id", schoolId);
  if (first.error) {
    if (!missingColumn(first.error.message)) raise(first.error);
    const retryPatch: Record<string, unknown> = { ...patch };
    if (/last_custody_at/i.test(first.error.message)) delete retryPatch.last_custody_at;
    if (/last_custody_time/i.test(first.error.message)) delete retryPatch.last_custody_time;
    const retry = await supabase.from("students").update(retryPatch).eq("school_id", schoolId);
    if (retry.error) {
      if (!missingColumn(retry.error.message)) raise(retry.error);
      const fallback = await supabase
        .from("students")
        .update({
          pickup_otp: null,
        })
        .eq("school_id", schoolId);
      if (fallback.error) raise(fallback.error);
    }
  }

  const stoppedTrips = await stopSchoolTrips(schoolId);
  const purged = await purgeExpiredLogs(schoolId);
  return {
    schoolId,
    resetStudents: students.length,
    unresolved,
    stoppedTrips,
    ...purged,
  };
}

async function schoolRetentionDays(schoolId: string): Promise<number> {
  const profile = await loadSchoolProfile({
    role: "admin",
    schoolId,
  });
  return profile.log_retention_days === 30 ? 30 : 14;
}

async function purgeExpiredLogs(schoolId: string): Promise<{
  retentionDays: number;
  purgedScanLogs: number;
  purgedCareLogs: number;
  purgedGpsLogs: number;
}> {
  const retentionDays = await schoolRetentionDays(schoolId);
  const cutoff = new Date(
    Date.now() - retentionDays * 24 * 60 * 60 * 1000,
  ).toISOString();
  const supabase = getSupabaseServer();

  async function purgeTable(
    table: "scan_logs" | "care_logs" | "bus_gps_logs",
  ): Promise<number> {
    const { data, error } = await supabase
      .from(table)
      .delete()
      .eq("school_id", schoolId)
      .lt("created_at", cutoff)
      .select("id");
    if (error) {
      if (missingRelation(error.message) || missingColumn(error.message)) return 0;
      raise(error);
    }
    return (data ?? []).length;
  }

  const [purgedScanLogs, purgedCareLogs, purgedGpsLogs] = await Promise.all([
    purgeTable("scan_logs"),
    purgeTable("care_logs"),
    purgeTable("bus_gps_logs"),
  ]);

  return { retentionDays, purgedScanLogs, purgedCareLogs, purgedGpsLogs };
}

export async function runCronJob(
  job: CronJobId,
  options?: { schoolId?: string },
): Promise<CronJobResult> {
  const schoolIds = await listSchoolIds(options?.schoolId);
  const results: CronSchoolResult[] = [];
  for (const schoolId of schoolIds) {
    if (job === "bus-sweep") results.push(await runBusSweepForSchool(schoolId));
    else if (job === "daily-digests") results.push(await runDailyDigestsForSchool(schoolId));
    else results.push(await runMidnightResetForSchool(schoolId));
  }
  return {
    job,
    ranAt: new Date().toISOString(),
    timezone: "Africa/Lagos",
    schools: schoolIds.length,
    results,
  };
}
