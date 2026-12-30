import { formatTime } from "@/lib/format";
import type { CareLog, ScanLog } from "@/lib/types";

export type DeliveryReceipt = {
  parent_acknowledged: boolean;
  acknowledged_at: string | null;
  alert_status: string | null;
};

export function receiptFromScan(log: ScanLog): DeliveryReceipt {
  return {
    parent_acknowledged: Boolean(log.parent_acknowledged),
    acknowledged_at: log.acknowledged_at ?? null,
    alert_status: log.alert_status ?? null,
  };
}

export function receiptFromCare(log: CareLog): DeliveryReceipt {
  return {
    parent_acknowledged: Boolean(log.parent_acknowledged),
    acknowledged_at: log.acknowledged_at ?? null,
    alert_status: log.alert_status ?? null,
  };
}

export function wasWhatsAppSent(alertStatus: string | null | undefined): boolean {
  const value = String(alertStatus ?? "").toLowerCase();
  return value.includes("whatsapp") || value.includes("wa.me");
}

export function whatsappAlertStatus(current: string | null | undefined): string {
  const status = String(current ?? "").trim() || "In-App Alert";
  if (wasWhatsAppSent(status)) return status;
  return `${status} · WhatsApp Sent`;
}

export function acknowledgedBadgeLabel(acknowledgedAt: string | null | undefined): string {
  return acknowledgedAt
    ? `✓ Acknowledged at ${formatTime(acknowledgedAt)}`
    : "✓ Acknowledged";
}

export function seenByParentLabel(acknowledgedAt: string | null | undefined): string {
  return acknowledgedAt
    ? `✅ Seen by Parent (${formatTime(acknowledgedAt)})`
    : "✅ Seen by Parent";
}
