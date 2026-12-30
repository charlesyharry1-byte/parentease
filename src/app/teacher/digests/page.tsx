"use client";

import { useEffect, useMemo, useState } from "react";
import { HeartPulse, Send } from "lucide-react";
import { DeliveryStatusPills } from "@/components/DeliveryStatusPills";
import { EmptyState } from "@/components/EmptyState";
import { LoadingState } from "@/components/LoadingState";
import { CLASS_BAND_TABS, classBand, classBandLabel } from "@/lib/class-level";
import { useAuth } from "@/lib/auth-context";
import { useData } from "@/lib/data-context";
import { receiptFromCare } from "@/lib/delivery-status";
import { formatTime, isToday } from "@/lib/format";
import { tapHaptic } from "@/lib/session";
import { listStudentCareLogs, listStudentScanLogs, markWhatsAppSent } from "@/lib/store";
import type { ClassBand, Student, WhatsAppPreviewPayload } from "@/lib/types";
import {
  endOfDayDigestMessage,
  sickBayAlertMessage,
  whatsappLaunchUrl,
} from "@/lib/whatsapp";

export default function TeacherDigestsPage() {
  const { session } = useAuth();
  const { ready, students, careLogs, recordCare, recordCareBatch, showWhatsApp, notify, refresh } =
    useData();
  const [band, setBand] = useState<ClassBand>("creche");
  const [busy, setBusy] = useState(false);
  const [alertStudentId, setAlertStudentId] = useState("");
  const [alertNote, setAlertNote] = useState("");
  const [alertTemp, setAlertTemp] = useState("");

  const classStudents = useMemo(
    () => students.filter((student) => classBand(student.section) === band),
    [students, band],
  );
  const alertStudent =
    classStudents.find((student) => student.id === alertStudentId) ||
    students.find((student) => student.id === alertStudentId) ||
    null;

  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
    const timer = window.setInterval(() => {
      void refresh({ silent: true });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [ready, refresh]);

  function todaySummary(studentId: string) {
    const logs = careLogs
      .filter(
        (log) =>
          log.student_id === studentId &&
          log.category !== "digest" &&
          isToday(log.created_at),
      )
      .slice()
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
    if (logs.length === 0) return "No care or academic notes logged yet today.";
    return logs
      .slice(-4)
      .map((log) => `${formatTime(log.created_at)} · ${log.action}`)
      .join(" · ");
  }

  async function compileDigest(student: Student): Promise<WhatsAppPreviewPayload> {
    const [logs, scans] = await Promise.all([
      listStudentCareLogs(student.id),
      listStudentScanLogs(student.id),
    ]);
    return {
      toName: student.parent_name,
      toPhone: student.parent_whatsapp,
      title: "Daily WhatsApp Digest",
      message: endOfDayDigestMessage(student, logs, scans),
    };
  }

  function launchWhatsApp(payload: WhatsAppPreviewPayload) {
    showWhatsApp(payload);
    void markWhatsAppSent({
      scanLogId: payload.scanLogId,
      careLogId: payload.careLogId,
      careLogIds: payload.careLogIds,
    }).catch(() => {
      // The digest still opens in WhatsApp if delivery bookkeeping fails.
    });
    window.open(
      whatsappLaunchUrl(payload.toPhone, payload.message),
      "_blank",
      "noopener,noreferrer",
    );
  }

  async function sendDigest(student: Student) {
    tapHaptic();
    setBusy(true);
    try {
      const payload = await compileDigest(student);
      const log = await recordCare({
        student_id: student.id,
        category: "digest",
        action: "Daily care digest sent",
        logged_by: session?.name || "Class Teacher",
      });
      launchWhatsApp({ ...payload, careLogId: log.id });
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not compile today’s digest.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  async function sendAllDigests() {
    if (classStudents.length === 0) return;
    tapHaptic();
    setBusy(true);
    try {
      const payloads: WhatsAppPreviewPayload[] = [];
      for (const student of classStudents) {
        payloads.push(await compileDigest(student));
      }
      const logs = await recordCareBatch(
        classStudents.map((student) => ({
          student_id: student.id,
          category: "digest" as const,
          action: "Daily care digest sent",
          logged_by: session?.name || "Class Teacher",
        })),
      );
      const stamped = payloads.map((payload, index) => ({
        ...payload,
        careLogId: logs[index]?.id,
      }));
      const [first, ...rest] = stamped;
      if (first) {
        launchWhatsApp({ ...first, remaining: rest });
      }
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not compile class digests.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  async function sendSickBayAlert() {
    if (!alertStudent) {
      notify("Choose a student for the urgent parent alert.", "error");
      return;
    }
    const note = alertNote.trim() || "Sick-Bay / Urgent Parent Alert";
    const temperature = alertTemp.trim() ? Number(alertTemp) : null;
    tapHaptic();
    setBusy(true);
    try {
      const log = await recordCare({
        student_id: alertStudent.id,
        category: "health",
        action:
          temperature != null
            ? `🏥 Sick-Bay Alert · ${temperature.toFixed(1)}°C`
            : "🏥 Sick-Bay Alert",
        temperature,
        note,
        urgent: true,
        logged_by: session?.name || "Class Teacher",
      });
      const payload: WhatsAppPreviewPayload = {
        toName: alertStudent.parent_name,
        toPhone: alertStudent.parent_whatsapp,
        title: "Urgent Sick-Bay Alert",
        message: sickBayAlertMessage(alertStudent, temperature, note, log.created_at),
        careLogId: log.id,
      };
      setAlertNote("");
      setAlertTemp("");
      launchWhatsApp(payload);
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <LoadingState label="Compiling today’s class digests…" />;

  return (
    <div className="space-y-4">
      <section className="rounded-[1.5rem] bg-gradient-to-br from-[#0D9488] to-[#3B0764] p-4 text-white shadow-md">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">
          Daily WhatsApp Digests
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">Parent updates & alerts</h1>
        <p className="mt-1 text-sm text-white/80">
          Send each child’s compiled day, queue the whole class, or fire a sick-bay alert.
        </p>
      </section>

      <section className="rounded-[1.5rem] bg-white p-2 shadow-sm">
        <div className="grid grid-cols-1 gap-2 lg:grid-cols-3">
          {CLASS_BAND_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                tapHaptic();
                setBand(tab.id);
                setAlertStudentId("");
              }}
              className={`tap rounded-2xl px-3 text-sm font-bold ${
                band === tab.id
                  ? "bg-[#3B0764] text-white"
                  : "bg-[#F5F3FF] text-[#3B0764]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-3 rounded-[1.5rem] bg-rose-50 p-4 shadow-sm">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-rose-800">
          <HeartPulse className="h-5 w-5" />
          Sick-Bay / Urgent Parent Alert
        </h2>
        <select
          value={alertStudentId}
          onChange={(event) => setAlertStudentId(event.target.value)}
          className="field"
        >
          <option value="">Choose a student…</option>
          {classStudents.map((student) => (
            <option key={student.id} value={student.id}>
              {student.full_name} · {student.section}
            </option>
          ))}
        </select>
        <input
          value={alertTemp}
          onChange={(event) => setAlertTemp(event.target.value)}
          inputMode="decimal"
          placeholder="Temperature (°C), optional"
          className="field"
        />
        <textarea
          value={alertNote}
          onChange={(event) => setAlertNote(event.target.value)}
          className="field min-h-[88px] py-3"
          placeholder="What should the parent know right now?"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => void sendSickBayAlert()}
          className="tap w-full rounded-2xl bg-rose-600 text-sm font-bold text-white disabled:opacity-60"
        >
          Send Urgent Parent Alert
        </button>
      </section>

      {classStudents.length > 0 ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void sendAllDigests()}
          className="tap flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0D9488] text-sm font-semibold text-white disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          Send All Class Digests
        </button>
      ) : null}

      {classStudents.length === 0 ? (
        <EmptyState
          icon={Send}
          title={`No ${classBandLabel(band)} students`}
          copy="Ask admin to enrol a student in this class level."
        />
      ) : (
        <div className="grid gap-3">
          {classStudents.map((student) => (
            <article key={student.id} className="rounded-[1.4rem] bg-white p-4 shadow-sm">
              <p className="text-xl font-extrabold">{student.full_name}</p>
              <p className="mt-1 text-sm text-muted">
                {student.section} · {student.parent_name}
              </p>
              <p className="mt-3 rounded-2xl bg-[#F8F5FF] px-3 py-3 text-sm text-ink">
                {todaySummary(student.id)}
              </p>
              {careLogs
                .filter(
                  (log) => log.student_id === student.id && isToday(log.created_at),
                )
                .slice()
                .sort((a, b) => b.created_at.localeCompare(a.created_at))
                .slice(0, 4)
                .map((log) => (
                  <div key={log.id} className="mt-3 rounded-2xl bg-[#F8F5FF] px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold">{log.action}</p>
                      <span className="text-xs text-muted">{formatTime(log.created_at)}</span>
                    </div>
                    <DeliveryStatusPills receipt={receiptFromCare(log)} />
                  </div>
                ))}
              <button
                type="button"
                disabled={busy}
                onClick={() => void sendDigest(student)}
                className="tap mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0D9488] text-sm font-semibold text-white disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                Send Live via WhatsApp
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
