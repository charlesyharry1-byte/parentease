"use client";

import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { QrCode, Share2 } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { LoadingState } from "@/components/LoadingState";
import { isSelfDismissEligible } from "@/lib/class-level";
import { useData } from "@/lib/data-context";
import { useParentPortal } from "@/lib/parent-portal-context";
import { tapHaptic } from "@/lib/session";
import { pickupPassQrValue } from "@/lib/store";
import type { PickupPass } from "@/lib/types";
import { pickupPassMessage } from "@/lib/whatsapp";

export default function ParentPickupPage() {
  const { ready, issuePickupPass, updateSelfDismiss, notify, showWhatsApp, refresh } =
    useData();
  const { selected, ready: portalReady } = useParentPortal();
  const [createdPass, setCreatedPass] = useState<{
    studentId: string;
    pass: PickupPass;
  } | null>(null);
  const [assistantName, setAssistantName] = useState("");
  const [assistantPhone, setAssistantPhone] = useState("+234");
  const [relationship, setRelationship] = useState("Nanny");
  const [busy, setBusy] = useState(false);
  const [dismissBusy, setDismissBusy] = useState(false);

  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
  }, [ready, refresh]);

  async function onCreatePass() {
    if (!selected) return;
    if (!assistantName.trim() || !assistantPhone.trim()) {
      notify("Enter the pickup assistant’s name and phone number.", "error");
      return;
    }
    tapHaptic();
    setBusy(true);
    try {
      const next = await issuePickupPass(selected.id, {
        name: assistantName,
        phone: assistantPhone,
        relationship,
      });
      setCreatedPass({ studentId: selected.id, pass: next });
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setBusy(false);
    }
  }

  async function onToggleSelfDismiss() {
    if (!selected) return;
    tapHaptic();
    setDismissBusy(true);
    try {
      await updateSelfDismiss(selected.id, !selected.can_self_dismiss);
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setDismissBusy(false);
    }
  }

  if (!ready || !portalReady) return <LoadingState label="Opening pickup permissions…" />;

  if (!selected) {
    return (
      <EmptyState
        icon={QrCode}
        title="No linked children"
        copy="This WhatsApp number is not on the student register."
      />
    );
  }

  const activePass =
    (createdPass?.studentId === selected.id ? createdPass.pass : null) ||
    selected.active_pickup_pass;

  return (
    <div className="space-y-4">
      <section className="rounded-[1.5rem] bg-white p-4 shadow-sm">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
          Pickup Assistant QR Pass & Permissions
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">{selected.full_name}</h1>
        <p className="mt-1 text-sm text-muted">
          Issue a single-day QR pass and 4-digit OTP, then share it on WhatsApp.
        </p>
      </section>

      <section className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm">
        <h2 className="font-bold">Create Pickup Assistant QR Pass</h2>
        <input
          value={assistantName}
          onChange={(e) => setAssistantName(e.target.value)}
          className="field"
          placeholder="Assistant name"
        />
        <input
          value={assistantPhone}
          onChange={(e) => setAssistantPhone(e.target.value)}
          className="field"
          placeholder="+234..."
          inputMode="tel"
        />
        <input
          value={relationship}
          onChange={(e) => setRelationship(e.target.value)}
          className="field"
          placeholder="Relationship"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => void onCreatePass()}
          className="tap w-full rounded-2xl bg-[#3B0764] font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Creating pass…" : "Generate single-day QR pass"}
        </button>
        {activePass ? (
          <div className="rounded-2xl bg-[#F8F5FF] p-4 text-center">
            <div className="flex justify-center">
              <QRCodeSVG
                value={pickupPassQrValue(selected.id, activePass.token)}
                size={168}
                level="M"
                includeMargin
              />
            </div>
            <p className="mt-3 text-sm font-semibold">
              {activePass.name} · {activePass.relationship}
            </p>
            <p className="mt-1 text-3xl font-extrabold tracking-[0.3em] text-[#3B0764]">
              {activePass.pin}
            </p>
            <p className="mt-1 text-xs text-muted">Valid today only · screenshot or share</p>
            <button
              type="button"
              onClick={() =>
                showWhatsApp({
                  toName: activePass.name,
                  toPhone: activePass.phone,
                  title: "Pickup Assistant Pass",
                  message: pickupPassMessage(selected, activePass),
                })
              }
              className="tap mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0D9488] font-semibold text-white"
            >
              <Share2 className="h-4 w-4" />
              Share via WhatsApp
            </button>
          </div>
        ) : null}
      </section>

      <section className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm">
        <h2 className="font-bold">Pre-approved guardians</h2>
        {selected.authorized_pickups.length === 0 ? (
          <p className="text-sm text-muted">No extra guardians are on file yet.</p>
        ) : (
          selected.authorized_pickups.map((person, index) => (
            <div key={`${person.phone}-${index}`} className="rounded-2xl bg-[#F8F5FF] px-3 py-3">
              <p className="font-semibold">{person.name || "Guardian"}</p>
              <p className="text-sm text-muted">
                {person.relationship || "Authorized pickup"} · {person.phone}
              </p>
            </div>
          ))
        )}
      </section>

      {isSelfDismissEligible(selected.section) ? (
        <section className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm">
          <h2 className="font-bold">Secondary Student Self-Dismissal</h2>
          <p className="text-sm text-muted">
            Upper Primary and Secondary students can leave the gate alone at closing
            time when this is on. Younger children still need an authorized pickup
            person or OTP.
          </p>
          <button
            type="button"
            disabled={dismissBusy}
            onClick={() => void onToggleSelfDismiss()}
            className={`tap w-full rounded-2xl font-semibold text-white disabled:opacity-60 ${
              selected.can_self_dismiss ? "bg-[#0D9488]" : "bg-[#3B0764]"
            }`}
          >
            {dismissBusy
              ? "Saving…"
              : selected.can_self_dismiss
                ? "Self-dismissal allowed · tap to turn off"
                : "Turn on unescorted gate exit"}
          </button>
        </section>
      ) : null}
    </div>
  );
}
