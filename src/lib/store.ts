import { apiRequest } from "./api-client";
import { CUSTODY } from "./constants";
import { deriveCustodyFromScans } from "./custody";
import { todayISODate } from "./format";
import type { SchoolProfile } from "./school-profile";
import type {
  AlertChannelPreference,
  ParentNotification,
} from "./parent-notifications";
import type {
  BulkStudentInput,
  BusTrip,
  CareLog,
  NewStaffInput,
  NewStudentInput,
  PickupPass,
  ScanAction,
  ScanLog,
  SessionUser,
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

export async function loadDesk(): Promise<{
  students: Student[];
  scanLogs: ScanLog[];
  careLogs: CareLog[];
  staff: StaffAccount[];
  schoolProfile: SchoolProfile;
}> {
  return apiRequest("/api/desk");
}

export async function listAdminStudents(): Promise<Student[]> {
  const data = await apiRequest<{ students: Student[] }>("/api/admin/students");
  return data.students;
}

export async function addStudent(input: NewStudentInput): Promise<Student> {
  const data = await apiRequest<{ student: Student }>("/api/admin/students", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data.student;
}

export async function addStudentsBulk(
  students: BulkStudentInput[],
): Promise<Student[]> {
  const data = await apiRequest<{ students: Student[]; imported: number }>(
    "/api/admin/students/bulk",
    {
      method: "POST",
      body: JSON.stringify({ students }),
    },
  );
  return data.students;
}

export async function addStaff(input: NewStaffInput): Promise<StaffAccount> {
  const data = await apiRequest<{ staff: StaffAccount }>("/api/staff", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data.staff;
}

export async function deleteStaff(id: string): Promise<void> {
  await apiRequest(`/api/staff/${id}`, { method: "DELETE" });
}

export async function transferCustody(input: {
  student_id: string;
  action: ScanAction;
  status: string;
  holder: string;
}): Promise<{ student: Student; log: ScanLog; gpsStopped?: boolean }> {
  return apiRequest("/api/custody", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function addCareLog(input: CareLogInput): Promise<CareLog> {
  const data = await apiRequest<{ logs: CareLog[] }>("/api/care", {
    method: "POST",
    body: JSON.stringify(input),
  });
  const log = data.logs[0];
  if (!log) throw new Error("Could not save the care update.");
  return log;
}

export async function addCareLogs(inputs: CareLogInput[]): Promise<CareLog[]> {
  const data = await apiRequest<{ logs: CareLog[] }>("/api/care", {
    method: "POST",
    body: JSON.stringify({ logs: inputs }),
  });
  return data.logs;
}

export async function generatePickupOtp(studentId: string): Promise<string> {
  const data = await apiRequest<{ otp: string }>(`/api/students/${studentId}/otp`, {
    method: "POST",
  });
  return data.otp;
}

export async function verifyPickupOtp(
  studentId: string,
  otp: string,
): Promise<boolean> {
  const data = await apiRequest<{ valid: boolean }>("/api/pickup/verify-otp", {
    method: "POST",
    body: JSON.stringify({ student_id: studentId, otp }),
  });
  return data.valid;
}

export async function createPickupPass(
  studentId: string,
  input: { name: string; phone: string; relationship: string },
  asParent = false,
): Promise<PickupPass> {
  if (asParent) {
    const data = await apiRequest<{ pass: PickupPass }>("/api/parent/pickup-pass", {
      method: "POST",
      body: JSON.stringify({ student_id: studentId, ...input }),
    });
    return data.pass;
  }
  const data = await apiRequest<{ pass: PickupPass }>(
    `/api/students/${studentId}/pickup-pass`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
  return data.pass;
}

export async function setSelfDismiss(
  studentId: string,
  canSelfDismiss: boolean,
  asParent = false,
): Promise<Student> {
  if (asParent) {
    const data = await apiRequest<{ student: Student }>("/api/parent/self-dismiss", {
      method: "POST",
      body: JSON.stringify({
        student_id: studentId,
        can_self_dismiss: canSelfDismiss,
      }),
    });
    return data.student;
  }
  const data = await apiRequest<{ student: Student }>("/api/admin/students", {
    method: "PATCH",
    body: JSON.stringify({
      id: studentId,
      can_self_dismiss: canSelfDismiss,
    }),
  });
  return data.student;
}

export async function saveSchoolProfile(
  input: Partial<SchoolProfile>,
): Promise<SchoolProfile> {
  const data = await apiRequest<{ profile: SchoolProfile }>("/api/school-profile", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  return data.profile;
}

export async function listStudentScanLogs(studentId: string): Promise<ScanLog[]> {
  const data = await apiRequest<{ scanLogs: ScanLog[] }>(
    `/api/students/${studentId}/logs`,
  );
  return data.scanLogs;
}

export async function listStudentCareLogs(studentId: string): Promise<CareLog[]> {
  const data = await apiRequest<{ careLogs: CareLog[] }>(
    `/api/students/${studentId}/logs`,
  );
  return data.careLogs;
}

export async function listParentChildren(): Promise<Student[]> {
  const data = await apiRequest<{ students: Student[] }>("/api/parent/children");
  return data.students;
}

export async function listParentNotifications(): Promise<{
  notifications: ParentNotification[];
  alert_channel_preference: AlertChannelPreference;
  children: Array<{
    id: string;
    full_name: string;
    alert_channel_preference: AlertChannelPreference;
  }>;
}> {
  return apiRequest("/api/parent/notifications");
}

export async function acknowledgeParentUpdate(input: {
  source: "scan" | "care";
  log_id: string;
}): Promise<{
  source: "scan" | "care";
  log_id: string;
  parent_acknowledged: true;
  acknowledged_at: string;
}> {
  return apiRequest("/api/parent/acknowledge", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function markWhatsAppSent(input: {
  scanLogId?: string;
  careLogId?: string;
  careLogIds?: string[];
}): Promise<void> {
  if (!input.scanLogId && !input.careLogId && !(input.careLogIds && input.careLogIds.length)) {
    return;
  }
  await apiRequest("/api/notify/whatsapp", {
    method: "POST",
    body: JSON.stringify({
      scan_log_id: input.scanLogId,
      care_log_id: input.careLogId,
      care_log_ids: input.careLogIds,
    }),
  });
}

export async function saveParentAlertPreference(
  preference: AlertChannelPreference,
  studentId?: string,
): Promise<{
  students: Student[];
  alert_channel_preference: AlertChannelPreference;
}> {
  return apiRequest("/api/parent/alert-preferences", {
    method: "POST",
    body: JSON.stringify({
      alert_channel_preference: preference,
      student_id: studentId,
    }),
  });
}

export async function listParentStudentLogs(
  studentId: string,
  options?: { history?: boolean },
): Promise<{
  scanLogs: ScanLog[];
  careLogs: CareLog[];
}> {
  const history = options?.history ? "&history=1" : "";
  return apiRequest(
    `/api/parent/logs?studentId=${encodeURIComponent(studentId)}${history}`,
  );
}

export async function getBusTripForRoute(
  routeName: string | null | undefined,
  asParent = false,
): Promise<BusTrip | null> {
  const route = routeName?.trim();
  if (!route) return null;
  const path = asParent
    ? `/api/parent/bus-trips?route=${encodeURIComponent(route)}`
    : `/api/bus-trips?route=${encodeURIComponent(route)}`;
  const data = await apiRequest<{ trip: BusTrip | null }>(path);
  return data.trip;
}

export async function startBusTrip(input: {
  route_name: string;
  driver_name: string;
}): Promise<BusTrip | null> {
  const data = await apiRequest<{ trip: BusTrip | null }>("/api/bus-trips", {
    method: "POST",
    body: JSON.stringify({ action: "start", ...input }),
  });
  return data.trip;
}

export async function updateBusTripLocation(input: {
  route_name: string;
  driver_name: string;
  latitude: number;
  longitude: number;
  speed_kmh: number;
}): Promise<void> {
  await apiRequest("/api/bus-trips", {
    method: "POST",
    body: JSON.stringify({ action: "location", ...input }),
  });
}

export async function stopBusTrip(routeName: string): Promise<void> {
  await apiRequest("/api/bus-trips", {
    method: "POST",
    body: JSON.stringify({ action: "stop", route_name: routeName }),
  });
}

export async function loginWithApi(input: {
  role: string;
  phone_or_email?: string;
  access_pin?: string;
  parent_whatsapp?: string;
}): Promise<SessionUser> {
  const data = await apiRequest<{ session: SessionUser }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data.session;
}

export async function logoutWithApi(): Promise<void> {
  await apiRequest("/api/auth/logout", { method: "POST" });
}

export async function readServerSession(): Promise<SessionUser | null> {
  const response = await fetch("/api/auth/session", {
    credentials: "include",
    cache: "no-store",
  });
  if (response.status === 401) return null;
  if (!response.ok) {
    throw new Error("Could not read the current session.");
  }
  const data = (await response.json()) as { session: SessionUser | null };
  return data.session;
}

export async function checkParentWhatsApp(phone: string): Promise<{
  parentName: string;
  parentWhatsapp: string;
}> {
  return apiRequest("/api/auth/parent-check", {
    method: "POST",
    body: JSON.stringify({ parent_whatsapp: phone }),
  });
}

export async function loadDemoParentWhatsApp(): Promise<string> {
  const data = await apiRequest<{ parentWhatsapp: string | null }>(
    "/api/auth/demo-parent",
  );
  return data.parentWhatsapp || "";
}

export function isOtpValid(student: Student, otp: string): boolean {
  return Boolean(student.pickup_otp) && student.pickup_otp === otp.trim();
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

export function findStudentByQr(
  students: Student[],
  code: string,
): Student | undefined {
  const value = code.trim();
  return students.find(
    (student) => student.qr_code === value || student.id === value,
  );
}
