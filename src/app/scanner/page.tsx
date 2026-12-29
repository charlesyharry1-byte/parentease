"use client";

import dynamic from "next/dynamic";
import { useCallback, useMemo, useState } from "react";
import { Bus, DoorOpen, ShieldCheck } from "lucide-react";
import { LoadingState } from "@/components/LoadingState";
import { PageHero } from "@/components/PageHero";
import { useData } from "@/lib/data-context";
import { schoolDayStats } from "@/lib/stats";
import { findStudentByQr, verifyPickupOtp } from "@/lib/store";
import type { PickupPerson, Student } from "@/lib/types";
import {
  busBoardingMessage,
  morningCheckInMessage,
  pickupReleaseMessage,
} from "@/lib/whatsapp";

const QrScanner = dynamic(
  () => import("@/components/QrScanner").then((mod) => mod.QrScanner),
  { ssr: false },
);

export default function ScannerPage() {
  const { ready, students, scanLogs, careLogs, recordScan, showWhatsApp, notify } =
    useData();
  const [selectedId, setSelectedId] = useState("");
  const [pickupOpen, setPickupOpen] = useState(false);
  const [otp, setOtp] = useState("");
  const [pickupError, setPickupError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const student = useMemo(
    () => students.find((item) => item.id === selectedId) || null,
    [students, selectedId],
  );
  const stats = useMemo(
    () => schoolDayStats(students, scanLogs, careLogs),
    [students, scanLogs, careLogs],
  );

  const onScan = useCallback(
    (code: string) => {
      const match = findStudentByQr(students, code);
      if (match) {
        setSelectedId(match.id);
        return;
      }
      notify("That QR badge is not on the live student register.", "error");
    },
    [students, notify],
  );

  async function morningCheckIn(current: Student) {
    setBusy(true);
    try {
      const log = await recordScan({
        student_id: current.id,
        action: "morning_checkin",
      });
      showWhatsApp({
        toName: current.parent_name,
        toPhone: current.parent_whatsapp,
        message: morningCheckInMessage(current, log.created_at),
      });
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setBusy(false);
    }
  }

  async function busBoarding(current: Student) {
    setBusy(true);
    try {
      const log = await recordScan({
        student_id: current.id,
        action: "bus_boarding",
      });
      showWhatsApp({
        toName: current.parent_name,
        toPhone: current.parent_whatsapp,
        message: busBoardingMessage(current, log.created_at),
      });
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setBusy(false);
    }
  }

  async function releasePickup(current: Student, pickedUpBy: string) {
    setBusy(true);
    try {
      const log = await recordScan({
        student_id: current.id,
        action: "afternoon_pickup",
        picked_up_by: pickedUpBy,
      });
      setPickupOpen(false);
      setOtp("");
      showWhatsApp({
        toName: current.parent_name,
        toPhone: current.parent_whatsapp,
        message: pickupReleaseMessage(current, log.created_at, pickedUpBy),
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
      if (!valid) {
        setPickupError("That 4-digit code does not match the parent pickup OTP.");
        notify("Pickup OTP was not accepted.", "error");
        return;
      }
      await releasePickup(student, `OTP pickup (${otp})`);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Could not check the pickup OTP. Try again.";
      setPickupError(message);
      notify(message, "error");
    } finally {
      setBusy(false);
    }
  }

  if (!ready) {
    return <LoadingState label="Loading students for the gate scanner…" />;
  }

  return (
    <div className="space-y-4">
      <PageHero
        eyebrow="Gate Guard & Bus Minder"
        title="Scanner"
        copy="Scan a QR badge or look up a student, then tap one giant action."
        stats={[
          { label: "Checked In", value: String(stats.checkedIn), accent: "teal" },
          { label: "Pending Pickups", value: String(stats.pendingPickups), accent: "amber" },
          { label: "Bus Boardings", value: String(stats.busBoardings), accent: "teal" },
          { label: "On Register", value: String(students.length), accent: "indigo" },
        ]}
      />

      <QrScanner onScan={onScan} />

      <label className="block space-y-1 rounded-2xl border border-teal-200 bg-teal-50 p-5 text-teal-900 shadow-sm transition-all hover:shadow-md">
        <span className="text-sm font-semibold">Manual Student Lookup</span>
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="h-12 w-full rounded-2xl border border-teal-200 bg-white px-3 text-base focus:outline-none focus:ring-2 focus:ring-purple-600"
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
        <section className="space-y-4 rounded-2xl border border-teal-200 bg-teal-50 p-5 text-teal-900 shadow-sm transition-all hover:shadow-md">
          <div>
            <h2 className="text-2xl font-extrabold">{student.full_name}</h2>
            <span className="mt-2 inline-flex rounded-full bg-[#0D9488] px-3 py-1 text-sm font-semibold text-white">
              {student.section}
            </span>
            <p className="mt-2 text-sm text-teal-800">
              Parent: {student.parent_name} · {student.parent_whatsapp}
            </p>
            {student.bus_route ? (
              <p className="text-sm text-teal-800">Bus route: {student.bus_route}</p>
            ) : null}
          </div>

          <div>
            <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-teal-800">
              Authorized Pickup List
            </h3>
            <ul className="space-y-2">
              {student.authorized_pickups.map((person) => (
                <li
                  key={`${person.name}-${person.phone}`}
                  className="rounded-2xl bg-white px-3 py-2 text-sm shadow-sm"
                >
                  <span className="font-semibold">{person.name}</span>
                  {person.relationship ? ` · ${person.relationship}` : ""}
                  <span className="block text-muted">{person.phone}</span>
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => void morningCheckIn(student)}
            className="flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-[#0D9488] text-lg font-bold text-white shadow-sm transition-all hover:bg-teal-700 hover:shadow-md disabled:opacity-60"
          >
            <ShieldCheck className="h-6 w-6" />
            {busy ? "Saving check-in…" : "Morning Gate Check-In"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void busBoarding(student)}
            className="flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-lg font-bold text-white shadow-sm transition-all hover:bg-emerald-700 hover:shadow-md disabled:opacity-60"
          >
            <Bus className="h-6 w-6" />
            {busy ? "Saving bus boarding…" : "School Bus Boarding"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setPickupError(null);
              setPickupOpen(true);
            }}
            className="flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-[#4C1D95] text-lg font-bold text-white shadow-sm transition-all hover:bg-[#2E1065] hover:shadow-md disabled:opacity-60"
          >
            <DoorOpen className="h-6 w-6" />
            Afternoon Pickup Release
          </button>
        </section>
      ) : null}

      {pickupOpen && student ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#2E1065]/60 p-3 sm:items-center">
          <div className="w-full max-w-md space-y-3 rounded-2xl border border-white/70 bg-white p-5 shadow-md">
            <h3 className="text-lg font-bold">Confirm pickup person</h3>
            <p className="text-sm text-muted">
              Select an approved adult, or enter the 4-digit parent OTP.
            </p>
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
                className="h-14 w-full rounded-2xl bg-plum-soft px-4 text-left font-semibold text-[#4C1D95] transition-all hover:bg-[#4C1D95] hover:text-white disabled:opacity-60"
              >
                {person.name}
                <span className="block text-xs font-medium text-muted">
                  {person.phone}
                </span>
              </button>
            ))}
            <div className="rounded-2xl bg-indigo-50 p-3">
              <label className="text-sm font-semibold">
                Parent One-Time Pickup Code (OTP)
              </label>
              <input
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 4))}
                inputMode="numeric"
                maxLength={4}
                placeholder="4-digit code"
                className="mt-2 h-12 w-full rounded-2xl border border-indigo-200 px-3 text-center text-2xl tracking-[0.4em] focus:outline-none focus:ring-2 focus:ring-purple-600"
              />
              {pickupError ? (
                <p className="mt-2 text-sm text-rose-600">{pickupError}</p>
              ) : null}
              <button
                type="button"
                disabled={busy || otp.length !== 4}
                onClick={() => void confirmOtp()}
                className="mt-3 h-12 w-full rounded-2xl bg-[#4C1D95] font-semibold text-white transition-all hover:bg-[#2E1065] disabled:opacity-60"
              >
                {busy ? "Checking OTP…" : "Release with OTP"}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setPickupOpen(false)}
              className="h-12 w-full rounded-2xl border border-slate-200 font-semibold transition hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
