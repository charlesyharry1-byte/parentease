"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckSquare, DoorOpen, GraduationCap, HeartPulse, Send, Square } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { EntranceReceiveScanner } from "@/components/EntranceReceiveScanner";
import { LoadingState } from "@/components/LoadingState";
import { RequireRole } from "@/components/RequireRole";
import {
  CLASS_BAND_TABS,
  classBand,
  classBandLabel,
  sectionsForBand,
} from "@/lib/class-level";
import {
  BATCH_CARE_ACTIONS,
  CARE_EMOJI_PRESETS,
  CUSTODY,
  PRIMARY_ACADEMIC_PRESETS,
  PRIMARY_BATCH_ACTIONS,
  PRIMARY_WELLNESS_PRESETS,
  SECONDARY_ATTENDANCE_PRESETS,
  SECONDARY_BATCH_ACTIONS,
  SECONDARY_CONDUCT_PRESETS,
  pickedUpStatus,
} from "@/lib/constants";
import { isAtEntrance, isInClass, isPickedUp } from "@/lib/custody";
import { useAuth } from "@/lib/auth-context";
import { useData } from "@/lib/data-context";
import { tapHaptic } from "@/lib/session";
import { listStudentCareLogs, listStudentScanLogs } from "@/lib/store";
import {
  type CareCategory,
  type ClassBand,
  type Student,
  type WhatsAppPreviewPayload,
} from "@/lib/types";
import {
  endOfDayDigestMessage,
  exeatAlertMessage,
  sickBayAlertMessage,
} from "@/lib/whatsapp";

export default function TeacherPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <TeacherModule />
    </RequireRole>
  );
}

function isPresent(student: Student): boolean {
  if (isPickedUp(student.custody_status)) return false;
  if (student.custody_status === CUSTODY.home) return false;
  return isInClass(student.custody_status) || isAtEntrance(student.custody_status);
}

function batchActionsFor(band: ClassBand) {
  if (band === "primary") return PRIMARY_BATCH_ACTIONS;
  if (band === "secondary") return SECONDARY_BATCH_ACTIONS;
  return BATCH_CARE_ACTIONS;
}

function TeacherModule() {
  const { session } = useAuth();
  const {
    ready,
    students,
    careLogs,
    recordCare,
    recordCareBatch,
    recordCustody,
    showWhatsApp,
    notify,
    refresh,
  } = useData();
  const [band, setBand] = useState<ClassBand>("creche");
  const [active, setActive] = useState<Student | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [homeworkNote, setHomeworkNote] = useState("");
  const [temperature, setTemperature] = useState("");
  const [urgent, setUrgent] = useState(false);
  const [busy, setBusy] = useState(false);

  const classStudents = useMemo(
    () =>
      students.filter((student) => sectionsForBand(band).includes(student.section)),
    [students, band],
  );
  const presentStudents = useMemo(
    () => classStudents.filter(isPresent),
    [classStudents],
  );
  const entranceStudents = useMemo(
    () => classStudents.filter((student) => isAtEntrance(student.custody_status)),
    [classStudents],
  );
  const selectedStudents = useMemo(
    () => classStudents.filter((student) => selectedIds.includes(student.id)),
    [classStudents, selectedIds],
  );
  const batchActions = batchActionsFor(band);

  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
    const timer = window.setInterval(() => {
      void refresh({ silent: true });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [ready, refresh]);

  const todayCount = (studentId: string) =>
    careLogs.filter((log) => log.student_id === studentId && log.category !== "digest")
      .length;
  const liveActive = active
    ? students.find((student) => student.id === active.id) || active
    : null;
  const activeBand = liveActive ? classBand(liveActive.section) : band;

  function switchBand(next: ClassBand) {
    tapHaptic();
    setBand(next);
    setSelectedIds([]);
    setActive(null);
    setNote("");
    setHomeworkNote("");
    setTemperature("");
    setUrgent(false);
  }

  function toggleSelected(studentId: string) {
    tapHaptic();
    setSelectedIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId],
    );
  }

  function selectAllPresent() {
    tapHaptic();
    setSelectedIds(presentStudents.map((student) => student.id));
  }

  async function receiveInClass(student: Student, options?: { quiet?: boolean }) {
    if (isInClass(student.custody_status) || isPickedUp(student.custody_status)) {
      return;
    }
    if (!isAtEntrance(student.custody_status)) {
      notify(
        `${student.full_name} must be received at the school entrance before class handover.`,
        "error",
      );
      throw new Error("Entrance receive required");
    }
    await recordCustody(
      {
        student_id: student.id,
        action: "class_received",
        status: CUSTODY.inClass,
        holder: session?.name || "Class Teacher",
      },
      { silent: true },
    );
    if (!options?.quiet) {
      notify(`${student.full_name} is now in class.`, "success", 2000);
    }
  }

  async function acceptAllIntoClass() {
    if (entranceStudents.length === 0) return;
    tapHaptic();
    setBusy(true);
    try {
      for (const student of entranceStudents) {
        await receiveInClass(student, { quiet: true });
      }
      notify(
        `${entranceStudents.length} student${entranceStudents.length === 1 ? "" : "s"} accepted into class.`,
        "success",
      );
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setBusy(false);
    }
  }

  async function logCare(
    student: Student,
    category: CareCategory,
    action: string,
    extra?: { temperature?: number | null; urgent?: boolean; note?: string | null },
  ) {
    tapHaptic();
    setBusy(true);
    try {
      await receiveInClass(student);
      const urgentAlert = Boolean(extra?.urgent);
      const log = await recordCare({
        student_id: student.id,
        category,
        action,
        temperature: extra?.temperature,
        note: extra?.note ?? (note.trim() || null),
        urgent: urgentAlert,
        logged_by: session?.name || "Class Teacher",
      });
      setNote("");
      if (urgentAlert) {
        showWhatsApp({
          toName: student.parent_name,
          toPhone: student.parent_whatsapp,
          title: "Urgent Sick-Bay Alert",
          message: sickBayAlertMessage(
            student,
            extra?.temperature ?? null,
            action,
            log.created_at,
          ),
        });
      }
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setBusy(false);
    }
  }

  async function saveHomeworkNote(student: Student) {
    const value = homeworkNote.trim();
    if (!value) {
      notify("Type today’s homework note first.", "error");
      return;
    }
    await logCare(student, "academics", `📝 Homework Note · ${value}`, {
      note: value,
    });
    setHomeworkNote("");
  }

  async function issueExeat(student: Student) {
    tapHaptic();
    setBusy(true);
    try {
      await receiveInClass(student);
      const log = await recordCare({
        student_id: student.id,
        category: "exeat",
        action: "🚪 Mid-Day Exeat Pass Issued",
        note: note.trim() || null,
        logged_by: session?.name || "Class Teacher",
      });
      const result = await recordCustody({
        student_id: student.id,
        action: "afternoon_pickup",
        status: pickedUpStatus("Mid-Day Exeat"),
        holder: "Mid-Day Exeat",
      });
      setNote("");
      setActive(null);
      showWhatsApp({
        toName: student.parent_name,
        toPhone: student.parent_whatsapp,
        title: "Mid-Day Exeat Pass",
        message: exeatAlertMessage(
          student,
          result.log.created_at || log.created_at,
          session?.name || "Class Teacher",
          log.note,
        ),
      });
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setBusy(false);
    }
  }

  async function applyBatch(action: (typeof BATCH_CARE_ACTIONS)[number]) {
    if (selectedStudents.length === 0) {
      notify("Select students first, or tap Select All Present.", "error");
      return;
    }
    tapHaptic();
    setBusy(true);
    try {
      for (const student of selectedStudents) {
        await receiveInClass(student);
      }
      await recordCareBatch(
        selectedStudents.map((student) => ({
          student_id: student.id,
          category: action.category,
          action: action.action,
          logged_by: session?.name || "Class Teacher",
        })),
      );
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setBusy(false);
    }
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

  async function sendDigest(student: Student) {
    tapHaptic();
    setBusy(true);
    try {
      const payload = await compileDigest(student);
      await recordCare({
        student_id: student.id,
        category: "digest",
        action: "Daily care digest sent",
        logged_by: session?.name || "Class Teacher",
      });
      showWhatsApp(payload);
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
      await recordCareBatch(
        classStudents.map((student) => ({
          student_id: student.id,
          category: "digest" as const,
          action: "Daily care digest sent",
          logged_by: session?.name || "Class Teacher",
        })),
      );
      const [first, ...rest] = payloads;
      if (first) showWhatsApp({ ...first, remaining: rest });
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not compile class digests.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <LoadingState label="Loading class students…" />;

  const tabCopy = CLASS_BAND_TABS.find((tab) => tab.id === band);

  return (
    <div className="space-y-4">
      <section className="rounded-[1.5rem] bg-gradient-to-br from-[#F97316] to-[#3B0764] p-4 text-white shadow-md">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">
          Class Teacher Desk
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">Live class desk</h1>
        <p className="mt-1 text-sm text-white/80">
          Receive morning arrivals, accept them into class, then log care and send digests.
        </p>
      </section>

      <EntranceReceiveScanner scannerId="teacher-entrance-qr" students={students} />

      {entranceStudents.length > 0 ? (
        <section className="space-y-3 rounded-[1.5rem] bg-amber-50 p-4 shadow-sm">
          <p className="text-base font-extrabold text-amber-950">
            {entranceStudents.length} Student{entranceStudents.length === 1 ? "" : "s"} Arrived
            at Entrance — Ready for Class Handover
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void acceptAllIntoClass()}
            className="tap w-full rounded-2xl bg-[#0D9488] text-sm font-bold text-white disabled:opacity-60"
          >
            Accept All into Class
          </button>
        </section>
      ) : null}

      <section className="rounded-[1.5rem] bg-white p-2 shadow-sm">
        <div className="grid grid-cols-1 gap-2 lg:grid-cols-3">
          {CLASS_BAND_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchBand(tab.id)}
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
        <p className="mt-2 px-2 text-xs text-muted">{tabCopy?.copy}</p>
      </section>

      {classStudents.length > 0 ? (
        <section className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wide text-muted">
              Quick Batch Action
            </h2>
            <p className="text-xs font-semibold text-[#3B0764]">
              {selectedStudents.length} selected
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={selectAllPresent}
              className="tap rounded-2xl bg-[#3B0764] px-2 text-sm font-bold text-white"
            >
              Select All Present
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="tap rounded-2xl bg-[#F5F3FF] px-2 text-sm font-bold text-[#3B0764]"
            >
              Clear selection
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {batchActions.map((action) => (
              <button
                key={action.id}
                type="button"
                disabled={busy}
                onClick={() => void applyBatch(action)}
                className="tap rounded-2xl bg-[#F97316] px-3 text-sm font-bold text-white disabled:opacity-60"
              >
                {action.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void sendAllDigests()}
            className="tap flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0D9488] text-sm font-semibold text-white disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            Send All Class Digests
          </button>
        </section>
      ) : null}

      {classStudents.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title={`No ${classBandLabel(band)} students`}
          copy="Ask admin to enrol a student in this class level."
        />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {classStudents.map((student) => {
            const selected = selectedIds.includes(student.id);
            return (
              <article key={student.id} className="rounded-[1.4rem] bg-white p-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => toggleSelected(student.id)}
                    className="tap mt-1 rounded-xl p-1 text-[#3B0764]"
                    aria-label={selected ? `Unselect ${student.full_name}` : `Select ${student.full_name}`}
                  >
                    {selected ? (
                      <CheckSquare className="h-6 w-6" />
                    ) : (
                      <Square className="h-6 w-6" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      tapHaptic();
                      if (!isInClass(student.custody_status)) {
                        notify(
                          isAtEntrance(student.custody_status)
                            ? `Tap In Class to accept ${student.full_name} before logging care.`
                            : `${student.full_name} must be received at the school entrance first.`,
                          "info",
                        );
                        return;
                      }
                      setActive(student);
                      setNote("");
                      setHomeworkNote("");
                      setTemperature("");
                      setUrgent(false);
                    }}
                    className="tap min-w-0 flex-1 text-left"
                  >
                    <p className="text-xl font-extrabold">{student.full_name}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <span className="rounded-full bg-[#3B0764] px-2.5 py-1 text-xs font-semibold text-white">
                        {student.section}
                      </span>
                      <span className="rounded-full bg-[#0D9488] px-2.5 py-1 text-xs font-semibold text-white">
                        {student.custody_status}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-muted">
                      {todayCount(student.id)} class updates today
                    </p>
                  </button>
                </div>
                {isAtEntrance(student.custody_status) ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      tapHaptic();
                      void receiveInClass(student);
                    }}
                    className="tap mt-3 w-full rounded-2xl bg-[#3B0764] text-sm font-bold text-white disabled:opacity-60"
                  >
                    In Class
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void sendDigest(student)}
                  className="tap mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0D9488] text-sm font-semibold text-white disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  Send Daily WhatsApp Digest
                </button>
              </article>
            );
          })}
        </div>
      )}

      {liveActive ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#3B0764]/60 p-3">
          <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-[1.5rem] bg-white p-4 shadow-md lg:max-w-2xl">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold">{liveActive.full_name}</h2>
                <p className="text-sm text-muted">
                  {liveActive.section} · {liveActive.custody_status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActive(null)}
                className="tap rounded-full px-3 text-sm font-semibold text-[#3B0764]"
              >
                Close
              </button>
            </div>

            {activeBand === "creche" ? (
              <>
                <EmojiSection
                  title="Feeding"
                  presets={CARE_EMOJI_PRESETS.feeding}
                  disabled={busy}
                  onPick={(preset) =>
                    void logCare(liveActive, preset.category, preset.action)
                  }
                />
                <EmojiSection
                  title="Nap"
                  presets={CARE_EMOJI_PRESETS.sleep}
                  disabled={busy}
                  onPick={(preset) =>
                    void logCare(liveActive, preset.category, preset.action)
                  }
                />
                <EmojiSection
                  title="Diaper / Potty"
                  presets={CARE_EMOJI_PRESETS.hygiene}
                  disabled={busy}
                  onPick={(preset) =>
                    void logCare(liveActive, preset.category, preset.action)
                  }
                />

                <section className="mt-4 space-y-2 rounded-2xl border border-rose-200 bg-rose-50 p-3">
                  <h3 className="flex items-center gap-2 font-bold text-rose-700">
                    <HeartPulse className="h-4 w-4" />
                    Mood / Temp Check
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {CARE_EMOJI_PRESETS.mood.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          if (preset.label === "Temp Check") {
                            const tempValue = temperature ? Number(temperature) : null;
                            void logCare(
                              liveActive,
                              "health",
                              tempValue != null
                                ? `🌡️ Temp Check · ${tempValue.toFixed(1)}°C`
                                : "🌡️ Temp Check",
                              { temperature: tempValue, urgent },
                            );
                            return;
                          }
                          void logCare(liveActive, preset.category, preset.action);
                        }}
                        className="tap flex min-h-[72px] flex-col items-center justify-center rounded-2xl bg-white px-2 text-center shadow-sm disabled:opacity-60"
                      >
                        <span className="text-2xl leading-none">{preset.emoji}</span>
                        <span className="mt-1 text-xs font-bold text-[#3B0764]">
                          {preset.label}
                        </span>
                      </button>
                    ))}
                  </div>
                  <input
                    value={temperature}
                    onChange={(e) => setTemperature(e.target.value)}
                    inputMode="decimal"
                    placeholder="Temperature (°C) for Temp Check"
                    className="field"
                  />
                  <label className="flex min-h-[56px] items-center gap-2 rounded-2xl bg-white px-3 text-sm font-semibold">
                    <input
                      type="checkbox"
                      checked={urgent}
                      onChange={(e) => setUrgent(e.target.checked)}
                    />
                    Urgent Sick-Bay WhatsApp Alert
                  </label>
                </section>
              </>
            ) : null}

            {activeBand === "primary" ? (
              <>
                <EmojiSection
                  title="Academics"
                  presets={PRIMARY_ACADEMIC_PRESETS}
                  disabled={busy}
                  onPick={(preset) =>
                    void logCare(liveActive, preset.category, preset.action)
                  }
                />
                <EmojiSection
                  title="Wellness"
                  presets={PRIMARY_WELLNESS_PRESETS}
                  disabled={busy}
                  onPick={(preset) =>
                    void logCare(liveActive, preset.category, preset.action)
                  }
                />
                <label className="mt-4 block space-y-1">
                  <span className="text-sm font-semibold text-muted">
                    Today&apos;s Homework Note
                  </span>
                  <input
                    value={homeworkNote}
                    onChange={(e) => setHomeworkNote(e.target.value)}
                    className="field"
                    placeholder="e.g. Math Exercise 4B"
                  />
                </label>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void saveHomeworkNote(liveActive)}
                  className="tap mt-2 w-full rounded-2xl bg-[#3B0764] text-sm font-semibold text-white disabled:opacity-60"
                >
                  Save homework note
                </button>
              </>
            ) : null}

            {activeBand === "secondary" ? (
              <>
                <EmojiSection
                  title="Attendance & Academics"
                  presets={SECONDARY_ATTENDANCE_PRESETS}
                  disabled={busy}
                  onPick={(preset) =>
                    void logCare(liveActive, preset.category, preset.action)
                  }
                />
                <EmojiSection
                  title="Conduct & Welfare"
                  presets={SECONDARY_CONDUCT_PRESETS}
                  disabled={busy}
                  onPick={(preset) =>
                    void logCare(liveActive, preset.category, preset.action)
                  }
                />
                <button
                  type="button"
                  disabled={busy || isPickedUp(liveActive.custody_status)}
                  onClick={() => void issueExeat(liveActive)}
                  className="tap mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#F97316] text-sm font-bold text-white disabled:opacity-60"
                >
                  <DoorOpen className="h-4 w-4" />
                  Issue Mid-Day Exeat Pass
                </button>
              </>
            ) : null}

            <label className="mt-4 block space-y-1">
              <span className="text-sm font-semibold text-muted">
                Custom note (optional)
              </span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="field min-h-[88px] py-3"
                placeholder="Only type if you need to add extra detail"
              />
            </label>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function EmojiSection({
  title,
  presets,
  disabled,
  onPick,
}: {
  title: string;
  presets: { emoji: string; label: string; action: string; category: CareCategory }[];
  disabled: boolean;
  onPick: (preset: {
    emoji: string;
    label: string;
    action: string;
    category: CareCategory;
  }) => void;
}) {
  return (
    <section className="mt-4 space-y-2">
      <h3 className="text-sm font-bold uppercase tracking-wide text-muted">{title}</h3>
      <div className="grid grid-cols-2 gap-2">
        {presets.map((preset) => (
          <button
            key={preset.label}
            type="button"
            disabled={disabled}
            onClick={() => onPick(preset)}
            className="tap flex min-h-[72px] flex-col items-center justify-center rounded-2xl bg-[#FFF7ED] px-2 text-center shadow-sm ring-1 ring-[#F97316]/20 disabled:opacity-60"
          >
            <span className="text-2xl leading-none">{preset.emoji}</span>
            <span className="mt-1 text-xs font-bold text-[#3B0764]">{preset.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
