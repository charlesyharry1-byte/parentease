"use client";

import { useEffect, useMemo, useState } from "react";
import { HeartPulse, Plus, Send } from "lucide-react";
import { DeliveryStatusPills } from "@/components/DeliveryStatusPills";
import { EmptyState } from "@/components/EmptyState";
import { LoadingState } from "@/components/LoadingState";
import {
  TeacherLogDrawer,
  type TeacherLogDraft,
} from "@/components/teacher/TeacherLogDrawer";
import { CLASS_BAND_TABS, classBand, classBandLabel } from "@/lib/class-level";
import { useAuth } from "@/lib/auth-context";
import { useData } from "@/lib/data-context";
import { isInClass } from "@/lib/custody";
import { receiptFromCare } from "@/lib/delivery-status";
import { formatTime, isToday } from "@/lib/format";
import { tapHaptic } from "@/lib/session";
import { listStudentCareLogs, listStudentScanLogs, markWhatsAppSent } from "@/lib/store";
import {
  digestSentToday,
  isWaitingAtEntrance,
  noteCategoryFor,
  todayClassLogs,
} from "@/lib/teacher-desk";
import type { ClassBand, Student, WhatsAppPreviewPayload } from "@/lib/types";
import {
  endOfDayDigestMessage,
  sickBayAlertMessage,
  whatsappLaunchUrl,
} from "@/lib/whatsapp";

type QueueItem = {
  student: Student;
  payload: WhatsAppPreviewPayload;
};

export default function TeacherDigestsPage() {
  const { session } = useAuth();
  const { ready, students, careLogs, recordCare, recordCareBatch, showWhatsApp, notify, refresh } =
    useData();
  const [band, setBand] = useState<ClassBand>("creche");
  const [busy, setBusy] = useState(false);
  const [alertStudentId, setAlertStudentId] = useState("");
  const [alertNote, setAlertNote] = useState("");
  const [alertTemp, setAlertTemp] = useState("");
  const [quickLogStudent, setQuickLogStudent] = useState<Student | null>(null);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [sentIds, setSentIds] = useState<string[]>([]);
  const [queueDone, setQueueDone] = useState(false);

  const classStudents = useMemo(
    () => students.filter((student) => classBand(student.section) === band),
    [students, band],
  );
  const readyStudents = useMemo(
    () =>
      classStudents.filter(
        (student) => todayClassLogs(careLogs, student.id).length > 0,
      ),
    [classStudents, careLogs],
  );
  const alertStudent =
    classStudents.find((student) => student.id === alertStudentId) ||
    students.find((student) => student.id === alertStudentId) ||
    null;
  const liveQuickLog = quickLogStudent
    ? students.find((student) => student.id === quickLogStudent.id) || quickLogStudent
    : null;
  const currentQueueItem = queue[queueIndex] ?? null;

  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
    const timer = window.setInterval(() => {
      void refresh({ silent: true });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [ready, refresh]);

  function todaySummary(studentId: string) {
    const logs = todayClassLogs(careLogs, studentId);
    if (logs.length === 0) return "No care or academic notes logged yet today.";
    return logs
      .slice(-4)
      .map((log) => `${formatTime(log.created_at)} · ${log.action}`)
      .join(" · ");
  }

  function studentSent(studentId: string) {
    if (sentIds.includes(studentId)) return true;
    const logs = todayClassLogs(careLogs, studentId);
    if (logs.length === 0) return digestSentToday(careLogs, studentId);
    const latestLog = logs[logs.length - 1]?.created_at || "";
    const latestDigest = careLogs
      .filter(
        (log) =>
          log.student_id === studentId &&
          log.category === "digest" &&
          isToday(log.created_at),
      )
      .map((log) => log.created_at)
      .sort()
      .at(-1);
    return Boolean(latestDigest && latestDigest >= latestLog);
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

  function launchWhatsApp(
    payload: WhatsAppPreviewPayload,
    options?: { preview?: boolean },
  ) {
    if (options?.preview !== false) {
      showWhatsApp(payload);
    }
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

  async function markDigestSent(
    student: Student,
    payload: WhatsAppPreviewPayload,
    options?: { preview?: boolean },
  ) {
    const log = await recordCare({
      student_id: student.id,
      category: "digest",
      action: "Daily care digest sent",
      logged_by: session?.name || "Class Teacher",
    });
    launchWhatsApp({ ...payload, careLogId: log.id }, options);
    setSentIds((prev) =>
      prev.includes(student.id) ? prev : [...prev, student.id],
    );
  }

  async function sendDigest(student: Student) {
    tapHaptic();
    setBusy(true);
    try {
      const payload = await compileDigest(student);
      await markDigestSent(student, payload);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not compile today’s digest.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  async function startReadyQueue() {
    const pending = readyStudents.filter((student) => !studentSent(student.id));
    if (pending.length === 0) {
      notify(
        readyStudents.length === 0
          ? "No students have logs yet today. Add a quick log first."
          : "Every ready digest in this class has already been sent.",
        "info",
      );
      return;
    }
    tapHaptic();
    setBusy(true);
    try {
      const items: QueueItem[] = [];
      for (const student of pending) {
        items.push({ student, payload: await compileDigest(student) });
      }
      setQueue(items);
      setQueueIndex(0);
      setQueueDone(false);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not compile class digests.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  async function sendCurrentAndNext() {
    if (!currentQueueItem) return;
    tapHaptic();
    setBusy(true);
    try {
      await markDigestSent(currentQueueItem.student, currentQueueItem.payload, {
        preview: false,
      });
      if (queueIndex >= queue.length - 1) {
        setQueue([]);
        setQueueIndex(0);
        setQueueDone(true);
      } else {
        setQueueIndex((index) => index + 1);
      }
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not send this digest.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  function openQuickLog(student: Student) {
    tapHaptic();
    if (!isInClass(student.custody_status)) {
      notify(
        isWaitingAtEntrance(student)
          ? `Accept ${student.full_name} into class on the Entrance tab before logging care.`
          : `${student.full_name} must be received at the school entrance first.`,
        "info",
      );
      return;
    }
    setQuickLogStudent(student);
  }

  async function saveQuickLog(draft: TeacherLogDraft) {
    if (!liveQuickLog) return;
    tapHaptic();
    setBusy(true);
    try {
      const tempValue = draft.temperature.trim()
        ? Number(draft.temperature)
        : null;
      const loggedBy = session?.name || "Class Teacher";
      const chipLogs = draft.chips.map((chip) => {
        const isTemp = chip.label === "Temp Check";
        return {
          student_id: liveQuickLog.id,
          category: chip.category,
          action:
            isTemp && tempValue != null
              ? `🌡️ Temp Check · ${tempValue.toFixed(1)}°C`
              : chip.action,
          temperature: isTemp ? tempValue : undefined,
          note: draft.note || null,
          urgent: Boolean(isTemp && draft.urgent),
          logged_by: loggedBy,
        };
      });
      const inputs =
        chipLogs.length > 0
          ? chipLogs
          : [
              {
                student_id: liveQuickLog.id,
                category: noteCategoryFor(classBand(liveQuickLog.section)),
                action: `📝 Note · ${draft.note}`,
                note: draft.note,
                logged_by: loggedBy,
              },
            ];
      const logs = await recordCareBatch(inputs);
      const urgentLog = logs.find((log) => log.urgent);
      if (urgentLog) {
        showWhatsApp({
          toName: liveQuickLog.parent_name,
          toPhone: liveQuickLog.parent_whatsapp,
          title: "Urgent Sick-Bay Alert",
          message: sickBayAlertMessage(
            liveQuickLog,
            tempValue,
            urgentLog.action,
            urgentLog.created_at,
          ),
          careLogId: urgentLog.id,
        });
      }
      setQuickLogStudent(null);
    } catch {
      // Toast is shown by the data layer.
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
        <h1 className="mt-1 text-2xl font-extrabold">Send parent digests</h1>
        <p className="mt-1 text-sm text-white/80">
          Check who is ready, then send WhatsApp updates one parent at a time.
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
                setQueue([]);
                setQueueIndex(0);
                setQueueDone(false);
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

      {classStudents.length > 0 ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void startReadyQueue()}
          className="tap flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0D9488] px-3 text-sm font-extrabold text-white disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          Send All Ready Digests (Step-by-Step WhatsApp Queue)
        </button>
      ) : null}

      {queueDone ? (
        <section className="rounded-[1.5rem] bg-emerald-600 px-4 py-3 text-sm font-extrabold text-white shadow-sm">
          ✅ All ready parent digests in this class have been sent.
        </section>
      ) : null}

      {currentQueueItem ? (
        <section className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-md ring-2 ring-[#25D366]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0D9488]">
            Guided dispatch
          </p>
          <h2 className="text-xl font-extrabold">
            Sending Digest {queueIndex + 1} of {queue.length}:{" "}
            {currentQueueItem.student.full_name} → {currentQueueItem.student.parent_name}
          </h2>
          <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-2xl bg-[#F8F5FF] px-3 py-3 font-sans text-sm leading-5 text-ink">
            {currentQueueItem.payload.message}
          </pre>
          <button
            type="button"
            disabled={busy}
            onClick={() => void sendCurrentAndNext()}
            className="tap w-full rounded-2xl bg-[#25D366] text-base font-extrabold text-white disabled:opacity-60"
          >
            Open WhatsApp & Next →
          </button>
          <button
            type="button"
            onClick={() => {
              setQueue([]);
              setQueueIndex(0);
            }}
            className="tap w-full rounded-2xl bg-[#F5F3FF] text-sm font-bold text-[#3B0764]"
          >
            Pause queue
          </button>
        </section>
      ) : null}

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

      {classStudents.length === 0 ? (
        <EmptyState
          icon={Send}
          title={`No ${classBandLabel(band)} students`}
          copy="Ask admin to enrol a student in this class level."
        />
      ) : (
        <div className="grid gap-3">
          {classStudents.map((student) => {
            const logsToday = todayClassLogs(careLogs, student.id);
            const readyToSend = logsToday.length > 0;
            const sent = studentSent(student.id);
            return (
              <article key={student.id} className="rounded-[1.4rem] bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xl font-extrabold">{student.full_name}</p>
                    <p className="mt-1 text-sm text-muted">
                      {student.section} · {student.parent_name}
                    </p>
                  </div>
                  {sent ? (
                    <span className="rounded-full bg-emerald-600 px-2.5 py-1 text-xs font-extrabold text-white">
                      Sent ✓
                    </span>
                  ) : readyToSend ? (
                    <span className="rounded-full bg-[#0D9488] px-2.5 py-1 text-xs font-extrabold text-white">
                      Ready to Send ({logsToday.length}{" "}
                      {logsToday.length === 1 ? "log" : "logs"} today)
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-extrabold text-amber-900">
                      No Logs Yet Today
                    </span>
                  )}
                </div>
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
                {!readyToSend ? (
                  <button
                    type="button"
                    onClick={() => openQuickLog(student)}
                    className="tap mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] text-sm font-extrabold text-white"
                  >
                    <Plus className="h-4 w-4" />
                    Add Quick Log
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void sendDigest(student)}
                    className="tap mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0D9488] text-sm font-semibold text-white disabled:opacity-60"
                  >
                    <Send className="h-4 w-4" />
                    {sent ? "Send Again via WhatsApp" : "Send Live via WhatsApp"}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}

      {liveQuickLog ? (
        <TeacherLogDrawer
          key={liveQuickLog.id}
          open
          band={classBand(liveQuickLog.section)}
          students={[liveQuickLog]}
          careLogs={careLogs}
          busy={busy}
          onClose={() => setQuickLogStudent(null)}
          onSave={saveQuickLog}
        />
      ) : null}
    </div>
  );
}
