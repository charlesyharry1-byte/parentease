import { apiRequest } from "./api-client";
import type { BillingSummary } from "./subscription";
import type { CareLog, ScanLog, Student, SubscriptionInvoice } from "./types";

export async function setStudentBusTier(
  studentId: string,
  usesSchoolBus: boolean,
  busRoute?: string | null,
): Promise<Student> {
  const data = await apiRequest<{ student: Student }>("/api/admin/students", {
    method: "PATCH",
    body: JSON.stringify({
      id: studentId,
      uses_school_bus: usesSchoolBus,
      bus_route: busRoute,
    }),
  });
  return data.student;
}

export async function listAdminStudentLogs(studentId: string): Promise<{
  scanLogs: ScanLog[];
  careLogs: CareLog[];
}> {
  return apiRequest(`/api/admin/students/${studentId}/logs`);
}

export async function loadBillingSummary(): Promise<BillingSummary> {
  const data = await apiRequest<{ summary: BillingSummary }>("/api/admin/billing");
  return data.summary;
}

export async function startSchoolSubscriptionPayment(): Promise<{
  mode: "paystack" | "test";
  authorizationUrl?: string;
  reference?: string;
  summary?: BillingSummary;
  invoice?: SubscriptionInvoice;
}> {
  return apiRequest("/api/admin/billing/pay", { method: "POST" });
}

export async function verifySchoolSubscriptionPayment(reference: string): Promise<{
  summary: BillingSummary;
  invoice: SubscriptionInvoice;
}> {
  return apiRequest("/api/admin/billing/verify", {
    method: "POST",
    body: JSON.stringify({ reference }),
  });
}
