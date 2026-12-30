import "server-only";

import { formatNaira } from "./format";
import { missingColumn, missingRelation } from "./mappers";
import { loadSchoolProfile, listStudentsForSession } from "./server-db";
import {
  billingBreakdown,
  paystackConfigured,
  type BillingSummary,
} from "./subscription";
import { getSupabaseServer } from "./supabaseServer";
import type { SessionPayload } from "./auth-token";
import type { Student, SubscriptionInvoice } from "./types";

function receiptHtml(input: {
  schoolName: string;
  reference: string;
  amount: number;
  standardCount: number;
  busCount: number;
  paymentMode: string;
  paidAt: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>ParentEase Platform Receipt ${input.reference}</title>
  <style>
    body { font-family: Georgia, serif; color: #1f1235; padding: 32px; }
    h1 { margin: 0 0 8px; }
    p { margin: 4px 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 24px; }
    td, th { border-bottom: 1px solid #ddd; padding: 8px 0; text-align: left; }
    .total { font-size: 20px; font-weight: 700; }
  </style>
</head>
<body>
  <h1>ParentEase Platform Invoice / Receipt</h1>
  <p>${input.schoolName}</p>
  <p>Reference: ${input.reference}</p>
  <p>Paid: ${new Date(input.paidAt).toLocaleString("en-NG")}</p>
  <p>Mode: ${input.paymentMode === "paystack" ? "Paystack" : "Test settlement"}</p>
  <table>
    <tr><th>Item</th><th>Amount</th></tr>
    <tr><td>${input.standardCount} Standard students × ₦5,000</td><td>${formatNaira(input.standardCount * 5000)}</td></tr>
    <tr><td>${input.busCount} Bus-enabled students × ₦8,000</td><td>${formatNaira(input.busCount * 8000)}</td></tr>
    <tr><td class="total">Total termly subscription</td><td class="total">${formatNaira(input.amount)}</td></tr>
  </table>
  <p>This receipt confirms ParentEase platform subscription for the current term. School fees are collected by the school, not ParentEase.</p>
</body>
</html>`;
}

function mapInvoice(row: Record<string, unknown>): SubscriptionInvoice {
  return {
    id: String(row.id ?? ""),
    reference: String(row.reference ?? ""),
    amount: Number(row.amount ?? 0),
    standard_count: Number(row.standard_count ?? 0),
    bus_count: Number(row.bus_count ?? 0),
    payment_mode: String(row.payment_mode ?? "test"),
    status: String(row.status ?? "paid"),
    created_at: String(row.created_at ?? new Date().toISOString()),
    receipt_html: row.receipt_html ? String(row.receipt_html) : null,
  };
}

async function fallbackInvoiceFromSchool(
  session: SessionPayload,
  students: Student[],
  schoolName: string,
): Promise<SubscriptionInvoice[]> {
  const supabase = getSupabaseServer();
  const school = await supabase
    .from("schools")
    .select("last_subscription_payment_ref, last_subscription_paid_at")
    .eq("id", session.schoolId)
    .maybeSingle();
  const reference = String(school.data?.last_subscription_payment_ref ?? "").trim();
  if (!reference) return [];
  const breakdown = billingBreakdown(students);
  const paidAt = String(
    school.data?.last_subscription_paid_at ?? new Date().toISOString(),
  );
  return [
    {
      id: reference,
      reference,
      amount: breakdown.totalPaid || breakdown.totalDue,
      standard_count: breakdown.standardCount,
      bus_count: breakdown.busCount,
      payment_mode: "test",
      status: "paid",
      created_at: paidAt,
      receipt_html: receiptHtml({
        schoolName,
        reference,
        amount: breakdown.totalPaid || breakdown.totalDue,
        standardCount: breakdown.standardCount,
        busCount: breakdown.busCount,
        paymentMode: "test",
        paidAt,
      }),
    },
  ];
}

export async function listSubscriptionInvoices(
  session: SessionPayload,
  students: Student[] = [],
  schoolName = "ParentEase",
): Promise<SubscriptionInvoice[]> {
  try {
    const supabase = getSupabaseServer();
    const { data, error } = await supabase
      .from("subscription_invoices")
      .select("*")
      .eq("school_id", session.schoolId)
      .order("created_at", { ascending: false })
      .limit(12);
    if (!error && (data ?? []).length > 0) {
      return ((data ?? []) as Record<string, unknown>[]).map(mapInvoice);
    }
    if (error && !missingRelation(error.message) && !missingColumn(error.message)) {
      throw new Error(error.message);
    }
    return fallbackInvoiceFromSchool(session, students, schoolName);
  } catch {
    try {
      return fallbackInvoiceFromSchool(session, students, schoolName);
    } catch {
      return [];
    }
  }
}

export async function loadBillingSummary(
  session: SessionPayload,
): Promise<BillingSummary> {
  const [students, profile] = await Promise.all([
    listStudentsForSession(session),
    loadSchoolProfile(session),
  ]);
  const invoices = await listSubscriptionInvoices(
    session,
    students,
    profile.school_name,
  );
  return {
    ...billingBreakdown(students),
    schoolName: profile.school_name,
    paystackReady: paystackConfigured(),
    invoices,
  };
}

async function markUnpaidStudentsPaid(session: SessionPayload): Promise<Student[]> {
  const students = await listStudentsForSession(session);
  const unpaidIds = students
    .filter((student) => !student.subscription_paid)
    .map((student) => student.id);
  if (unpaidIds.length === 0) return students;
  const supabase = getSupabaseServer();
  const { error } = await supabase
    .from("students")
    .update({ subscription_paid: true })
    .eq("school_id", session.schoolId)
    .in("id", unpaidIds);
  if (error) {
    if (missingColumn(error.message)) {
      throw new Error(
        "Run the latest schema.sql so ParentEase subscription billing can be saved.",
      );
    }
    throw new Error(error.message);
  }
  return listStudentsForSession(session);
}

async function saveInvoice(
  session: SessionPayload,
  invoice: {
    reference: string;
    amount: number;
    standardCount: number;
    busCount: number;
    paymentMode: string;
    receiptHtml: string;
  },
): Promise<SubscriptionInvoice> {
  const createdAt = new Date().toISOString();
  const fallback: SubscriptionInvoice = {
    id: invoice.reference,
    reference: invoice.reference,
    amount: invoice.amount,
    standard_count: invoice.standardCount,
    bus_count: invoice.busCount,
    payment_mode: invoice.paymentMode,
    status: "paid",
    created_at: createdAt,
    receipt_html: invoice.receiptHtml,
  };
  try {
    const supabase = getSupabaseServer();
    const { data, error } = await supabase
      .from("subscription_invoices")
      .insert({
        school_id: session.schoolId,
        reference: invoice.reference,
        amount: invoice.amount,
        standard_count: invoice.standardCount,
        bus_count: invoice.busCount,
        payment_mode: invoice.paymentMode,
        status: "paid",
        receipt_html: invoice.receiptHtml,
      })
      .select("*")
      .single();
    await supabase
      .from("schools")
      .update({
        last_subscription_payment_ref: invoice.reference,
        last_subscription_paid_at: createdAt,
      })
      .eq("id", session.schoolId);
    if (!error && data) return mapInvoice(data as Record<string, unknown>);
    return fallback;
  } catch {
    return fallback;
  }
}

export async function settleSchoolSubscription(
  session: SessionPayload,
  input: {
    reference: string;
    paymentMode: "paystack" | "test";
  },
): Promise<{ summary: BillingSummary; invoice: SubscriptionInvoice }> {
  const before = await loadBillingSummary(session);
  if (before.balanceDue <= 0) {
    const existing =
      before.invoices.find((item) => item.reference === input.reference) ||
      before.invoices[0];
    if (existing) {
      return { summary: before, invoice: existing };
    }
    throw new Error("This term’s ParentEase subscription is already settled.");
  }
  await markUnpaidStudentsPaid(session);
  const paidAt = new Date().toISOString();
  const html = receiptHtml({
    schoolName: before.schoolName,
    reference: input.reference,
    amount: before.balanceDue,
    standardCount: before.standardCount,
    busCount: before.busCount,
    paymentMode: input.paymentMode,
    paidAt,
  });
  const invoice = await saveInvoice(session, {
    reference: input.reference,
    amount: before.balanceDue,
    standardCount: before.standardCount,
    busCount: before.busCount,
    paymentMode: input.paymentMode,
    receiptHtml: html,
  });
  const summary = await loadBillingSummary(session);
  return { summary, invoice };
}

export async function initializePaystackPayment(input: {
  email: string;
  amountNaira: number;
  reference: string;
  callbackUrl: string;
  schoolId: string;
}): Promise<{ authorizationUrl: string; reference: string }> {
  const secret = process.env.PAYSTACK_SECRET_KEY?.trim() || "";
  const response = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: input.email,
      amount: Math.round(input.amountNaira * 100),
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: {
        school_id: input.schoolId,
        product: "parentease_term_subscription",
      },
    }),
  });
  const payload = (await response.json()) as {
    status?: boolean;
    message?: string;
    data?: { authorization_url?: string; reference?: string };
  };
  if (!response.ok || !payload.status || !payload.data?.authorization_url) {
    throw new Error(payload.message || "Paystack could not start this payment.");
  }
  return {
    authorizationUrl: payload.data.authorization_url,
    reference: payload.data.reference || input.reference,
  };
}

export async function verifyPaystackPayment(reference: string): Promise<boolean> {
  const secret = process.env.PAYSTACK_SECRET_KEY?.trim() || "";
  const response = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      headers: { Authorization: `Bearer ${secret}` },
      cache: "no-store",
    },
  );
  const payload = (await response.json()) as {
    status?: boolean;
    data?: { status?: string };
  };
  return Boolean(response.ok && payload.status && payload.data?.status === "success");
}
