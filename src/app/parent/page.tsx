"use client";

import { useEffect, useMemo, useState } from "react";
import { KeyRound, Search, Wallet } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { LoadingState } from "@/components/LoadingState";
import { Logo } from "@/components/Logo";
import { PageHero } from "@/components/PageHero";
import { SCAN_ACTION_LABELS } from "@/lib/constants";
import { useData } from "@/lib/data-context";
import { formatNaira, formatTime } from "@/lib/format";
import { schoolDayStats } from "@/lib/stats";
import {
  findStudentsByWhatsApp,
  listStudentCareLogs,
  listStudentScanLogs,
} from "@/lib/store";
import type { CareLog, ScanLog, Student } from "@/lib/types";

type TimelineItem = {
  id: string;
  at: string;
  title: string;
  detail: string;
  tone: "teal" | "coral" | "amber";
};

export default function ParentPage() {
  const {
    ready,
    students,
    scanLogs,
    careLogs,
    issueOtp,
    settleFees,
    notify,
  } = useData();
  const [phone, setPhone] = useState("");
  const [loadedPhone, setLoadedPhone] = useState("");
  const [children, setChildren] = useState<Student[]>([]);
  const [lookingUp, setLookingUp] = useState(false);
  const [otpByStudent, setOtpByStudent] = useState<Record<string, string>>({});
  const [otpBusyId, setOtpBusyId] = useState<string | null>(null);
  const [timelines, setTimelines] = useState<Record<string, TimelineItem[]>>({});
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [paySuccess, setPaySuccess] = useState<string | null>(null);

  const stats = useMemo(
    () => schoolDayStats(students, scanLogs, careLogs),
    [students, scanLogs, careLogs],
  );

  async function loadParent(nextPhone: string) {
    if (!nextPhone.trim()) {
      notify("Enter the WhatsApp number registered with the school.", "error");
      return;
    }
    setLookingUp(true);
    setPaySuccess(null);
    try {
      const matches = await findStudentsByWhatsApp(nextPhone);
      setLoadedPhone(nextPhone);
      setChildren(matches);
      if (matches.length === 0) {
        notify("No student is linked to that WhatsApp number.", "error");
      }
    } catch (err) {
      notify(
        err instanceof Error
          ? err.message
          : "Could not look up that WhatsApp number.",
        "error",
      );
    } finally {
      setLookingUp(false);
    }
  }

  useEffect(() => {
    if (!loadedPhone) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setTimelineLoading(true);
      void (async () => {
        try {
          const matches = await findStudentsByWhatsApp(loadedPhone);
          const nextTimelines: Record<string, TimelineItem[]> = {};
          for (const child of matches) {
            nextTimelines[child.id] = await buildTimeline(child);
          }
          if (!cancelled) {
            setChildren(matches);
            setTimelines(nextTimelines);
          }
        } catch (err) {
          if (!cancelled) {
            notify(
              err instanceof Error
                ? err.message
                : "Could not load today’s live timeline.",
              "error",
            );
          }
        } finally {
          if (!cancelled) setTimelineLoading(false);
        }
      })();
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [loadedPhone, students, scanLogs, careLogs, notify]);

  async function onGenerateOtp(student: Student) {
    setOtpBusyId(student.id);
    try {
      const otp = await issueOtp(student.id);
      setOtpByStudent((prev) => ({ ...prev, [student.id]: otp }));
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setOtpBusyId(null);
    }
  }

  async function onPay(student: Student) {
    setPayingId(student.id);
    setPaySuccess(null);
    try {
      await settleFees(student.id);
      setPaySuccess(student.id);
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setPayingId(null);
    }
  }

  if (!ready) {
    return <LoadingState label="Opening the live parent portal…" />;
  }

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#2E1065] via-[#4C1D95] to-[#3B0764] p-5 text-center shadow-md">
        <div className="flex justify-center">
          <Logo framed="showcase" className="h-16 w-auto" preload />
        </div>
        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#FDBA74]">
          Parent Portal · No App Install Needed
        </p>
        <h1 className="mt-2 text-2xl font-extrabold text-white">Today with your child</h1>
        <p className="mt-1 text-sm text-white/80">
          Enter the WhatsApp number registered with the school.
        </p>
      </section>

      <PageHero
        eyebrow="Live school day"
        title="Today at a glance"
        copy="Gate arrivals, pending pickups, care logs, and fee recovery update as the school day moves."
        stats={[
          { label: "Checked In", value: String(stats.checkedIn), accent: "teal" },
          { label: "Pending Pickups", value: String(stats.pendingPickups), accent: "amber" },
          { label: "Crèche Logs", value: String(stats.crecheLogs), accent: "amber" },
          { label: "Fee Recovery", value: `${stats.feeRecovery}%`, accent: "indigo" },
        ]}
      />

      <section className="space-y-3 rounded-2xl border border-white/80 bg-white p-5 shadow-sm transition-all hover:shadow-md">
        <label className="block space-y-1">
          <span className="text-sm font-semibold">WhatsApp Phone Number</span>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+2348012345678"
            inputMode="tel"
            className="h-12 w-full rounded-2xl border border-slate-200 px-3 text-base focus:outline-none focus:ring-2 focus:ring-purple-600"
          />
        </label>
        <button
          type="button"
          disabled={lookingUp}
          onClick={() => void loadParent(phone)}
          className="h-12 w-full rounded-2xl bg-[#4C1D95] font-semibold text-white shadow-sm transition-all hover:bg-[#2E1065] hover:shadow-md disabled:opacity-60"
        >
          {lookingUp ? "Looking up your child…" : "Look Up My Child"}
        </button>
      </section>

      {lookingUp ? <LoadingState label="Searching the student register…" /> : null}

      {loadedPhone && !lookingUp && children.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No student linked"
          copy="No student is linked to that WhatsApp number."
        />
      ) : null}

      {children.map((student) => {
        const paid = student.term_fee - student.fee_balance;
        const timeline = timelines[student.id] || [];
        return (
          <article
            key={student.id}
            className="space-y-4 rounded-2xl border border-white/80 bg-white p-5 shadow-sm transition-all hover:shadow-md"
          >
            <div>
              <h2 className="text-xl font-extrabold">{student.full_name}</h2>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="inline-flex rounded-full bg-[#4C1D95] px-2.5 py-0.5 text-xs font-semibold text-white">
                  {student.section}
                </span>
                {student.bus_route ? (
                  <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
                    {student.bus_route}
                  </span>
                ) : null}
              </div>
            </div>

            <section>
              <h3 className="mb-2 font-bold">Live Today’s Timeline</h3>
              {timelineLoading ? (
                <p className="rounded-2xl border border-teal-200 bg-teal-50 px-3 py-3 text-sm text-teal-900">
                  Loading today’s gate and care updates…
                </p>
              ) : timeline.length === 0 ? (
                <p className="rounded-2xl border border-teal-200 bg-teal-50 px-3 py-3 text-sm text-teal-900">
                  No gate, bus, or care updates yet today.
                </p>
              ) : (
                <ol className="space-y-2">
                  {timeline.map((item) => (
                    <li
                      key={item.id}
                      className={`rounded-2xl border px-3 py-2 ${
                        item.tone === "coral"
                          ? "border-rose-200 bg-rose-50"
                          : item.tone === "amber"
                            ? "border-orange-200 bg-orange-50"
                            : "border-teal-200 bg-teal-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold">{item.title}</p>
                        <span className="text-xs text-muted">
                          {formatTime(item.at)}
                        </span>
                      </div>
                      <span
                        className={`mt-1 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          item.tone === "coral"
                            ? "bg-rose-600 text-white"
                            : item.tone === "amber"
                              ? "bg-[#F97316] text-white"
                              : "bg-[#0D9488] text-white"
                        }`}
                      >
                        {item.detail}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section className="rounded-2xl bg-indigo-50 p-3">
              <button
                type="button"
                disabled={otpBusyId === student.id}
                onClick={() => void onGenerateOtp(student)}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#4C1D95] font-semibold text-white shadow-sm transition-all hover:bg-[#2E1065] hover:shadow-md disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                {otpBusyId === student.id
                  ? "Saving pickup code…"
                  : "Generate 4-Digit Pickup OTP"}
              </button>
              {otpByStudent[student.id] ? (
                <p className="mt-3 text-center text-3xl font-extrabold tracking-[0.3em] text-[#4C1D95]">
                  {otpByStudent[student.id]}
                </p>
              ) : student.pickup_otp ? (
                <p className="mt-2 text-center text-sm text-muted">
                  An OTP is already saved. Generate a new one if needed.
                </p>
              ) : (
                <p className="mt-2 text-center text-sm text-muted">
                  Share this code with a driver, nanny, or relative for today’s pickup.
                </p>
              )}
            </section>

            <section
              className={`rounded-2xl border p-3 ${
                student.fee_balance > 0
                  ? "border-rose-200 bg-rose-50"
                  : "border-teal-200 bg-teal-50"
              }`}
            >
              <h3 className="mb-2 flex items-center gap-2 font-bold">
                <Wallet className="h-4 w-4" />
                School Fee Summary
              </h3>
              <dl className="space-y-1 text-sm">
                <Row label="Total Term Fee" value={formatNaira(student.term_fee)} />
                <Row label="Amount Paid" value={formatNaira(paid)} />
                <Row
                  label="Balance Remaining"
                  value={formatNaira(student.fee_balance)}
                />
              </dl>
              <button
                type="button"
                disabled={student.fee_balance <= 0 || payingId === student.id}
                onClick={() => void onPay(student)}
                className="mt-3 h-12 w-full rounded-2xl bg-[#0D9488] font-semibold text-white shadow-sm transition-all hover:bg-teal-700 hover:shadow-md disabled:opacity-50"
              >
                {payingId === student.id
                  ? "Recording payment…"
                  : student.fee_balance <= 0
                    ? "Fees Cleared"
                    : "Pay School Fees Online"}
              </button>
              {paySuccess === student.id ? (
                <p className="mt-2 text-center text-sm font-semibold text-[#0D9488]">
                  Payment recorded. Balance updated.
                </p>
              ) : null}
            </section>
          </article>
        );
      })}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

async function buildTimeline(student: Student): Promise<TimelineItem[]> {
  const [scans, cares] = await Promise.all([
    listStudentScanLogs(student.id),
    listStudentCareLogs(student.id),
  ]);
  const scanItems = scans.map((log: ScanLog) => ({
    id: `scan-${log.id}`,
    at: log.created_at,
    title: SCAN_ACTION_LABELS[log.action],
    detail:
      log.action === "afternoon_pickup"
        ? `Picked up by ${log.picked_up_by || "authorized person"}`
        : "School",
    tone: "teal" as const,
  }));
  const careItems = cares.map((log: CareLog) => ({
    id: `care-${log.id}`,
    at: log.created_at,
    title: log.urgent ? "Sick-Bay Alert" : "Care Update",
    detail: log.action,
    tone: log.urgent ? ("coral" as const) : ("amber" as const),
  }));
  return [...scanItems, ...careItems].sort((a, b) => a.at.localeCompare(b.at));
}
