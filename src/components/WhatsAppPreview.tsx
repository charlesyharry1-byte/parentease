"use client";

import { MessageCircle, Send, X } from "lucide-react";
import { useData } from "@/lib/data-context";
import { formatTime } from "@/lib/format";
import { markWhatsAppSent } from "@/lib/store";
import { whatsappLaunchUrl } from "@/lib/whatsapp";

export function WhatsAppPreview() {
  const { whatsapp, hideWhatsApp, showWhatsApp, schoolProfile } = useData();
  if (!whatsapp) return null;

  const stamp = formatTime(new Date().toISOString());
  const remaining = whatsapp.remaining ?? [];
  const launchUrl = whatsappLaunchUrl(whatsapp.toPhone, whatsapp.message);

  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-navy/60 p-3 sm:items-center">
      <div className="w-full max-w-md overflow-hidden rounded-3xl bg-[#ece5dd] shadow-2xl">
        <div className="flex items-center gap-3 bg-[#075e54] px-4 py-3 text-white">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
            <MessageCircle className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">
              {schoolProfile.school_name}
            </p>
            <p className="truncate text-xs text-white/80">
              {whatsapp.title || "ParentEase School Alerts"} · To {whatsapp.toName}
            </p>
          </div>
          <button
            type="button"
            onClick={hideWhatsApp}
            className="rounded-full p-2 hover:bg-white/10"
            aria-label="Close WhatsApp preview"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[58vh] space-y-3 overflow-y-auto px-4 py-5">
          <p className="text-center text-[11px] font-medium uppercase tracking-wide text-[#5c6b66]">
            WhatsApp alert
            {remaining.length > 0 ? ` · ${remaining.length} more in class` : ""}
          </p>
          <div className="ml-auto max-w-[92%] rounded-2xl rounded-tr-sm bg-[#dcf8c6] px-3 py-2 shadow">
            <pre className="whitespace-pre-wrap font-sans text-[13.5px] leading-5 text-[#111b21]">
              {whatsapp.message}
            </pre>
            <p className="mt-1 text-right text-[11px] text-[#667781]">
              {stamp} ✓✓
            </p>
          </div>
        </div>

        <div className="space-y-2 border-t border-black/5 bg-white px-4 py-3">
          <a
            href={launchUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => {
              void markWhatsAppSent({
                scanLogId: whatsapp.scanLogId,
                careLogId: whatsapp.careLogId,
                careLogIds: whatsapp.careLogIds,
              }).catch(() => {
                // Delivery badges still show in-app even if WhatsApp bookkeeping fails.
              });
            }}
            className="tap flex w-full items-center justify-center gap-2 rounded-2xl bg-[#25D366] text-base font-semibold text-white"
          >
            <Send className="h-4 w-4" />
            Open in WhatsApp
          </a>
          {remaining.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                const [next, ...rest] = remaining;
                showWhatsApp({ ...next, remaining: rest });
              }}
              className="tap h-14 w-full rounded-2xl bg-[#075e54] text-base font-semibold text-white"
            >
              Next parent digest
            </button>
          ) : null}
          <button
            type="button"
            onClick={hideWhatsApp}
            className="tap h-14 w-full rounded-2xl bg-teal text-base font-semibold text-white"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
