"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DoorOpen } from "lucide-react";
import { EntranceReceiveScanner } from "@/components/EntranceReceiveScanner";
import { LoadingState } from "@/components/LoadingState";
import { RequireRole } from "@/components/RequireRole";
import { canSelfDismissAtGate } from "@/lib/class-level";
import { pickedUpStatus } from "@/lib/constants";
import { useData } from "@/lib/data-context";
import { todayISODate } from "@/lib/format";
import { tapHaptic } from "@/lib/session";
import {
  findStudentByPickupPass,
  findStudentByQr,
  isPickupPassValid,
  verifyPickupOtp,
} from "@/lib/store";
import type { PickupPerson, Student } from "@/lib/types";
import { pickupReleaseMessage, selfDismissalMessage } from "@/lib/whatsapp";

const QrScanner = dynamic(
  () => import("@/components/QrScanner").then((mod) => mod.QrScanner),
  { ssr: false },
);

export default function SecurityPage() {
  return (
    <RequireRole roles={["gate"]}>
      <SecurityModule />
    </RequireRole>
  );
}

function SecurityModule() {
  const { ready, students, recordCustody, showWhatsApp, notify, refresh } = useData();
  const [mode, setMode] = useState<"entrance" | "pickup">("entrance");
  const [selectedId, setSelectedId] = useState("");
  const [pickupOpen, setPickupOpen] = useState(false);
  const [otp, setOtp] = useState("");
  const [passPin, setPassPin] = useState("");
  const [pickupError, setPickupError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingPass, setPendingPass] = useState<{
    student: Student;
    token: string;
  } | null>(null);

  const student = useMemo(
    () => students.find((item) => item.id === selectedId) || null,
    [students, selectedId],
  );

  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
    const timer = window.setInterval(() => {
      void refresh({ silent: true });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [ready, refresh]);

  const onScan = useCallback(
    (code: string) => {
      const passMatch = findStudentByPickupPass(students, code);
      if (passMatch) {
        setSelectedId(passMatch.student.id);
        setPendingPass(passMatch);
        setPickupOpen(true);
        setPickupError(null);
        return;
      }
      const match = findStudentByQr(students, code);
      if (match) {
        setSelectedId(match.id);
        setPendingPass(null);
        return;
      }
      notify("That QR code is not a student badge or pickup pass.", "error");
    },
    [students, notify],
  );

  async function releasePickup(
    current: Student,
    pickedUpBy: string,
    options?: { selfDismiss?: boolean },
  ) {
    tapHaptic();
    setBusy(true);
    try {
      const result = await recordCustody({
        student_id: current.id,
        action: "afternoon_pickup",
        status: options?.selfDismiss
          ? pickedUpStatus("Self-Dismissal")
          : pickedUpStatus(pickedUpBy),
        holder: pickedUpBy,
      });
      setPickupOpen(false);
      setOtp("");
      setPassPin("");
      setPendingPass(null);
      showWhatsApp({
        toName: current.parent_name,
        toPhone: current.parent_whatsapp,
        title: options?.selfDismiss ? "Self-Dismissal Release" : "Pickup Release",
        message: options?.selfDismiss
          ? selfDismissalMessage(current, result.log.created_at)
          : pickupReleaseMessage(current, result.log.created_at, pickedUpBy),
      });
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setBusy(false);
    }
  }

  async function confirmOtp() {
    if (!student) return;
    setBusy(true);
    setPickupError(null);
    try {
      const valid = await verifyPickupOtp(student.id, otp);
      const passPinValid =
        student.active_pickup_pass?.pin === otp.trim() &&
        student.active_pickup_pass.valid_on === todayISODate();
      if (!valid && !passPinValid) {
        setPickupError("That 4-digit code does not match today’s pickup PIN.");
        notify("Pickup OTP was not accepted.", "error");
        return;
      }
      const name = student.active_pickup_pass?.name || `OTP pickup (${otp})`;
      await releasePickup(student, name);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not check the pickup OTP.";
      setPickupError(message);
      notify(message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function confirmPass() {
    if (!pendingPass) return;
    const live = students.find((item) => item.id === pendingPass.student.id);
    if (!live || !isPickupPassValid(live, pendingPass.token, passPin || undefined)) {
      setPickupError("This pickup pass is not valid for today.");
      return;
    }
    if (passPin && live.active_pickup_pass?.pin !== passPin) {
      setPickupError("The 4-digit pass PIN does not match.");
      return;
    }
    await releasePickup(
      live,
      `${live.active_pickup_pass?.name} (${live.active_pickup_pass?.relationship})`,
    );
  }

  if (!ready) return <LoadingState label="Opening gate security…" />;

  return (
    <div className="space-y-4">
      <section className="rounded-[1.5rem] bg-gradient-to-br from-[#0D9488] to-[#3B0764] p-4 text-white shadow-md lg:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">
          Gate Security
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">Scan, receive, release</h1>
        <p className="mt-1 text-sm text-white/80">
          Receive morning arrivals at the school entrance, then verify afternoon pickup.
        </p>
      </section>

      <section className="rounded-[1.5rem] bg-white p-2 shadow-sm">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              tapHaptic();
              setMode("entrance");
            }}
            className={`tap rounded-2xl px-3 text-sm font-bold ${
              mode === "entrance" ? "bg-[#0D9488] text-white" : "bg-[#F5F3FF] text-[#3B0764]"
            }`}
          >
            Receive Students at School Entrance
          </button>
          <button
            type="button"
            onClick={() => {
              tapHaptic();
              setMode("pickup");
            }}
            className={`tap rounded-2xl px-3 text-sm font-bold ${
              mode === "pickup" ? "bg-[#3B0764] text-white" : "bg-[#F5F3FF] text-[#3B0764]"
            }`}
          >
            Afternoon Pickup
          </button>
        </div>
      </section>

      {mode === "entrance" ? (
        <EntranceReceiveScanner scannerId="security-entrance-qr" students={students} />
      ) : (
      <div className="grid gap-4 lg:grid-cols-2">
      <QrScanner
        scannerId="security-pickup-qr"
        onScan={onScan}
        hint="Scan a student badge or pickup assistant pass"
      />

      <div className="space-y-4">
      <label className="block space-y-1 rounded-[1.4rem] bg-white p-4 shadow-sm">
        <span className="text-sm font-semibold">Manual Student Lookup</span>
        <select
          value={selectedId}
          onChange={(e) => {
            setSelectedId(e.target.value);
            setPendingPass(null);
          }}
          className="field"
        >
          <option value="">Choose a student…</option>
          {students.map((item) => (
            <option key={item.id} value={item.id}>
              {item.full_name} · {item.section}
            </option>
          ))}
        </select>
      </label>

      {student ? (
        <section className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm">
          <div>
            <h2 className="text-2xl font-extrabold">{student.full_name}</h2>
            <p className="mt-1 text-sm text-muted">
              {student.section} · {student.custody_status}
            </p>
            <p className="text-sm text-muted">
              Holder: {student.last_custody_holder || "Unknown"}
            </p>
            {canSelfDismissAtGate(student) ? (
              <p className="mt-2 inline-flex rounded-full bg-emerald-500 px-3 py-1 text-xs font-bold text-white">
                Approved for Self-Dismissal
              </p>
            ) : student.section === "Secondary" || student.section === "Upper Primary" ? (
              <p className="mt-2 text-xs font-semibold text-muted">
                Closing-time exit still needs a guardian or parent OTP.
              </p>
            ) : null}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setPickupError(null);
              setPickupOpen(true);
            }}
            className="tap flex w-full items-center justify-center gap-2 rounded-2xl bg-[#3B0764] text-base font-bold text-white disabled:opacity-60"
          >
            <DoorOpen className="h-5 w-5" />
            Verify Afternoon Pickup
          </button>
        </section>
      ) : null}
      </div>
      </div>
      )}

      {pickupOpen && student ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#3B0764]/60 p-3">
          <div className="w-full max-w-md space-y-3 rounded-[1.5rem] bg-white p-4 shadow-md lg:max-w-lg">
            <h3 className="text-lg font-bold">Confirm pickup person</h3>
            {canSelfDismissAtGate(student) && !pendingPass ? (
              <div className="space-y-2 rounded-2xl bg-emerald-50 p-3">
                <p className="inline-flex rounded-full bg-emerald-500 px-3 py-1 text-xs font-bold text-white">
                  Approved for Self-Dismissal
                </p>
                <p className="text-sm text-emerald-950">
                  Parent permission is on. Release this student in one tap and
                  WhatsApp the parent.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void releasePickup(student, "Self-Dismissal", { selfDismiss: true })
                  }
                  className="tap w-full rounded-2xl bg-emerald-600 font-semibold text-white disabled:opacity-60"
                >
                  Release for self-dismissal
                </button>
              </div>
            ) : null}
            {pendingPass ? (
              <div className="rounded-2xl bg-teal-50 p-3 text-sm text-teal-950">
                Pickup pass scanned for {pendingPass.student.full_name}. Enter the
                4-digit pass PIN to release.
              </div>
            ) : (
              <p className="text-sm text-muted">
                Scan a pickup pass, choose an approved guardian, or enter the 4-digit OTP.
              </p>
            )}
            {student.authorized_pickups.map((person: PickupPerson) => (
              <button
                key={`${person.name}-${person.phone}`}
                type="button"
                disabled={busy}
                onClick={() =>
                  void releasePickup(
                    student,
                    `${person.name}${person.relationship ? ` (${person.relationship})` : ""}`,
                  )
                }
                className="tap w-full rounded-2xl bg-[#F5F3FF] px-4 text-left font-semibold text-[#3B0764]"
              >
                {person.name}
                <span className="block text-xs font-medium text-muted">{person.phone}</span>
              </button>
            ))}
            <input
              value={pendingPass ? passPin : otp}
              onChange={(e) => {
                const value = e.target.value.replace(/\D/g, "").slice(0, 4);
                if (pendingPass) setPassPin(value);
                else setOtp(value);
              }}
              inputMode="numeric"
              maxLength={4}
              placeholder="4-digit PIN / OTP"
              className="field text-center text-2xl tracking-[0.4em]"
            />
            {pickupError ? <p className="text-sm text-rose-600">{pickupError}</p> : null}
            <button
              type="button"
              disabled={busy || (pendingPass ? passPin.length !== 4 : otp.length !== 4)}
              onClick={() => void (pendingPass ? confirmPass() : confirmOtp())}
              className="tap w-full rounded-2xl bg-[#3B0764] font-semibold text-white disabled:opacity-60"
            >
              {busy ? "Checking…" : "Release child"}
            </button>
            <button
              type="button"
              onClick={() => {
                setPickupOpen(false);
                setPendingPass(null);
              }}
              className="tap w-full rounded-2xl border border-slate-200 font-semibold"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
