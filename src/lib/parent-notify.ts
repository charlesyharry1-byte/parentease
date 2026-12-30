import "server-only";

import { missingColumn } from "./mappers";
import {
  DEFAULT_ALERT_CHANNEL_PREFERENCE,
  normalizeAlertChannelPreference,
  wantsSmsBackup,
  type AlertChannelPreference,
} from "./parent-notifications";
import { getSupabaseServer } from "./supabaseServer";
import type { Student } from "./types";

export type ParentNotifyResult = {
  studentId: string;
  preference: AlertChannelPreference;
  inApp: true;
  smsRequested: boolean;
  smsSent: boolean;
  smsSkipped: boolean;
  reason: string;
  alertStatus: string;
};

function smsProviderConfigured(): boolean {
  return Boolean(
    process.env.TERMII_API_KEY?.trim() ||
      process.env.SMS_API_KEY?.trim() ||
      process.env.TWILIO_AUTH_TOKEN?.trim(),
  );
}

async function sendPaidSmsBackup(input: {
  phone: string;
  message: string;
}): Promise<boolean> {
  const termiiKey = process.env.TERMII_API_KEY?.trim();
  const termiiSender = process.env.TERMII_SENDER_ID?.trim() || "ParentEase";
  if (termiiKey) {
    const response = await fetch("https://api.ng.termii.com/api/sms/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: input.phone.replace(/\D/g, ""),
        from: termiiSender,
        sms: input.message,
        type: "plain",
        channel: "generic",
        api_key: termiiKey,
      }),
    });
    return response.ok;
  }
  return false;
}

export async function readAlertChannelPreference(
  studentId: string,
  schoolId: string,
): Promise<AlertChannelPreference> {
  const supabase = getSupabaseServer();
  const { data, error } = await supabase
    .from("students")
    .select("alert_channel_preference")
    .eq("id", studentId)
    .eq("school_id", schoolId)
    .maybeSingle();
  if (error) {
    if (missingColumn(error.message)) return DEFAULT_ALERT_CHANNEL_PREFERENCE;
    throw new Error(error.message);
  }
  return normalizeAlertChannelPreference(
    (data as { alert_channel_preference?: string | null } | null)
      ?.alert_channel_preference,
  );
}

export async function dispatchParentAlert(input: {
  schoolId: string;
  student: Pick<Student, "id" | "parent_whatsapp" | "alert_channel_preference">;
  message: string;
  scanLogId?: string;
}): Promise<ParentNotifyResult> {
  const preference = input.student.alert_channel_preference
    ? normalizeAlertChannelPreference(input.student.alert_channel_preference)
    : await readAlertChannelPreference(input.student.id, input.schoolId);

  const smsRequested = wantsSmsBackup(preference);
  let smsSent = false;
  let smsSkipped = !smsRequested;
  let reason = smsRequested
    ? "SMS backup is enabled for this parent."
    : "Parent chose In-App & Push Only, so paid SMS was skipped.";

  if (smsRequested && smsProviderConfigured()) {
    try {
      smsSent = await sendPaidSmsBackup({
        phone: input.student.parent_whatsapp,
        message: input.message,
      });
      reason = smsSent
        ? "SMS backup sent."
        : "SMS backup was requested but the provider did not accept the message.";
    } catch {
      smsSent = false;
      reason = "SMS backup was requested but the provider could not be reached.";
    }
  } else if (smsRequested) {
    smsSkipped = false;
    reason =
      "SMS backup is enabled. No paid SMS provider is configured, so the in-app alert still delivers the update.";
  }

  let alertStatus = smsSent
    ? "SMS Backup Sent"
    : smsRequested
      ? "In-App Alert · SMS Backup"
      : "In-App Alert";

  if (input.scanLogId) {
    const supabase = getSupabaseServer();
    const existing = await supabase
      .from("scan_logs")
      .select("alert_status")
      .eq("id", input.scanLogId)
      .eq("school_id", input.schoolId)
      .maybeSingle();
    const current = String(
      (existing.data as { alert_status?: string | null } | null)?.alert_status ?? "",
    );
    if (/whatsapp|wa\.me/i.test(current)) {
      alertStatus = current.toLowerCase().includes(alertStatus.toLowerCase())
        ? current
        : `${alertStatus} · WhatsApp Sent`;
    }
    await supabase
      .from("scan_logs")
      .update({ alert_status: alertStatus })
      .eq("id", input.scanLogId)
      .eq("school_id", input.schoolId);
  }

  return {
    studentId: input.student.id,
    preference,
    inApp: true,
    smsRequested,
    smsSent,
    smsSkipped,
    reason,
    alertStatus,
  };
}
