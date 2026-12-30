"use client";

import {
  seenByParentLabel,
  wasWhatsAppSent,
  type DeliveryReceipt,
} from "@/lib/delivery-status";

export function DeliveryStatusPills({ receipt }: { receipt: DeliveryReceipt }) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-semibold text-sky-800">
        📲 Delivered In-App
      </span>
      {wasWhatsAppSent(receipt.alert_status) ? (
        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
          💬 Sent via WhatsApp
        </span>
      ) : null}
      {receipt.parent_acknowledged ? (
        <span className="rounded-full bg-green-500 px-2 py-0.5 text-[11px] font-semibold text-white">
          {seenByParentLabel(receipt.acknowledged_at)}
        </span>
      ) : null}
    </div>
  );
}
