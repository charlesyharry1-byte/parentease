"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckSquare, GraduationCap, Square, UserRound, Users } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { LoadingState } from "@/components/LoadingState";
import {
  TeacherLogDrawer,
  type TeacherLogDraft,
} from "@/components/teacher/TeacherLogDrawer";
import {
  CLASS_BAND_TABS,
  classBand,
  classBandLabel,
} from "@/lib/class-level";
import { pickedUpStatus } from "@/lib/constants";
import { isInClass, isPickedUp } from "@/lib/custody";
import { useAuth } from "@/lib/auth-context";
import { useData } from "@/lib/data-context";
import { tapHaptic } from "@/lib/session";
import {
  isPresentInClass,
  isWaitingAtEntrance,
  noteCategoryFor,
  todayClassLogs,
} from "@/lib/teacher-desk";
import { type ClassBand, type Student } from "@/lib/types";
import { exeatAlertMessage, sickBayAlertMessage } from "@/lib/whatsapp";

type LogMode = "individual" | "batch";

export default function TeacherRosterPage() {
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
  const [mode, setMode] = useState<LogMode>("individual");
  const [active, setActive] = useState<Student | null>(null);
  const [batchOpen, setBatchOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [batchBanner, setBatchBanner] = useState<string | null>(null);

  const classStudents = useMemo(
    () => students.filter((student) => classBand(student.section) === band),
    [students, band],
  );
  const presentStudents = useMemo(
    () => classStudents.filter(isPresentInClass),
    [classStudents],
  );
  const selectedStudents = useMemo(
    () => classStudents.filter((student) => selectedIds.includes(student.id)),
    [classStudents, selectedIds],
  );
  const allPresentSelected =
    presentStudents.length > 0 &&
    presentStudents.every((student) => selectedIds.includes(student.id));

  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
    const timer = window.setInterval(() => {
      void refresh({ silent: true });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [ready, refresh]);

  const liveActive = active
    ? students.find((student) => student.id === active.id) || active
    : null;
  const drawerStudents = batchOpen
    ? selectedStudents.filter(isPresentInClass)
    : liveActive
      ? [liveActive]
      : [];
  const drawerBand = drawerStudents[0]
    ? classBand(drawerStudents[0].section)
    : band;

  function switchBand(next: ClassBand) {
    tapHaptic();
    setBand(next);
    setSelectedIds([]);
    setActive(null);
    setBatchOpen(false);
    setBatchBanner(null);
  }

  function switchMode(next: LogMode) {
    tapHaptic();
    setMode(next);
    setSelectedIds([]);
    setActive(null);
    setBatchOpen(false);
    setBatchBanner(null);
  }

  function toggleSelected(studentId: string) {
    tapHaptic();
    setSelectedIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId],
    );
  }

  function toggleSelectAll() {
    tapHaptic();
    if (allPresentSelected) {
      setSelectedIds([]);
      return;
    }
    setSelectedIds(presentStudents.map((student) => student.id));
  }

  function requireInClass(student: Student): boolean {
    if (isInClass(student.custody_status)) return true;
    notify(
      isWaitingAtEntrance(student)
        ? `Accept ${student.full_name} into class on the Entrance tab before logging care.`
        : `${student.full_name} must be received at the school entrance first.`,
      "info",
    );
    return false;
  }

  function openIndividual(student: Student) {
    tapHaptic();
    if (!requireInClass(student)) return;
    setActive(student);
  }

  function openBatchDrawer() {
    const readyStudents = selectedStudents.filter(isPresentInClass);
    if (readyStudents.length === 0) {
      notify("Select students who are already in class.", "error");
      return;
    }
    tapHaptic();
    setBatchOpen(true);
  }

  async function saveDraft(draft: TeacherLogDraft) {
    const targets = drawerStudents;
    if (targets.length === 0) return;
    const blocked = targets.find((student) => !isInClass(student.custody_status));
    if (blocked) {
      requireInClass(blocked);
      return;
    }

    tapHaptic();
    setBusy(true);
    try {
      const tempValue = draft.temperature.trim()
        ? Number(draft.temperature)
        : null;
      const loggedBy = session?.name || "Class Teacher";
      const inputs = targets.flatMap((student) => {
        const chipLogs = draft.chips.map((chip) => {
          const isTemp = chip.label === "Temp Check";
          return {
            student_id: student.id,
            category: chip.category,
            action:
              isTemp && tempValue != null
                ? `🌡️ Temp Check · ${tempValue.toFixed(1)}°C`
                : chip.action,
            temperature: isTemp ? tempValue : undefined,
            note: draft.note || null,
            urgent: Boolean(isTemp && draft.urgent && targets.length === 1),
            logged_by: loggedBy,
          };
        });
        if (chipLogs.length === 0 && draft.note) {
          return [
            {
              student_id: student.id,
              category: noteCategoryFor(classBand(student.section)),
              action: `📝 Note · ${draft.note}`,
              note: draft.note,
              temperature: undefined,
              urgent: false,
              logged_by: loggedBy,
            },
          ];
        }
        return chipLogs;
      });

      const logs = await recordCareBatch(inputs);
      const urgentLog = logs.find((log) => log.urgent);
      if (urgentLog && targets.length === 1) {
        const student = targets[0];
        showWhatsApp({
          toName: student.parent_name,
          toPhone: student.parent_whatsapp,
          title: "Urgent Sick-Bay Alert",
          message: sickBayAlertMessage(
            student,
            tempValue,
            urgentLog.action,
            urgentLog.created_at,
          ),
          careLogId: urgentLog.id,
        });
      }

      if (targets.length > 1) {
        setSelectedIds([]);
        setBatchOpen(false);
        setBatchBanner(`✅ Updated ${targets.length} students at once`);
      } else {
        setActive(null);
      }
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setBusy(false);
    }
  }

  async function issueExeat(student: Student) {
    if (!requireInClass(student)) return;
    tapHaptic();
    setBusy(true);
    try {
      const log = await recordCare({
        student_id: student.id,
        category: "exeat",
        action: "🚪 Mid-Day Exeat Pass Issued",
        logged_by: session?.name || "Class Teacher",
      });
      const result = await recordCustody({
        student_id: student.id,
        action: "afternoon_pickup",
        status: pickedUpStatus("Mid-Day Exeat"),
        holder: "Mid-Day Exeat",
      });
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
        careLogId: log.id,
        scanLogId: result.log.id,
      });
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <LoadingState label="Loading class students…" />;

  const tabCopy = CLASS_BAND_TABS.find((tab) => tab.id === band);
  const showBatchBar = mode === "batch" && selectedStudents.length > 0 && !batchOpen;

  return (
    <div className={`space-y-4 ${showBatchBar ? "pb-44" : ""}`}>
      <section className="rounded-[1.5rem] bg-gradient-to-br from-[#F97316] to-[#3B0764] p-4 text-white shadow-md">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">
          Class Roster & Care
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">Log today’s updates</h1>
        <p className="mt-1 text-sm text-white/80">
          Choose one student, or switch to batch mode and update many children at once.
        </p>
      </section>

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

      <section className="rounded-[1.5rem] bg-white p-2 shadow-sm">
        <p className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
          How do you want to log?
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => switchMode("individual")}
            className={`tap flex items-center justify-center gap-2 rounded-2xl px-3 text-sm font-extrabold ${
              mode === "individual"
                ? "bg-[#F97316] text-white"
                : "bg-[#FFF7ED] text-[#3B0764]"
            }`}
          >
            <UserRound className="h-4 w-4" />
            Log 1 Student
          </button>
          <button
            type="button"
            onClick={() => switchMode("batch")}
            className={`tap flex items-center justify-center gap-2 rounded-2xl px-3 text-sm font-extrabold ${
              mode === "batch"
                ? "bg-[#3B0764] text-white"
                : "bg-[#F5F3FF] text-[#3B0764]"
            }`}
          >
            <Users className="h-4 w-4" />
            Select Multiple Students
          </button>
        </div>
        <p className="mt-2 px-2 text-xs text-muted">
          {mode === "individual"
            ? "Tap a student card to open today’s update drawer."
            : "Tick students, then use the bar at the bottom to add the same update to all of them."}
        </p>
      </section>

      {batchBanner ? (
        <section className="rounded-[1.5rem] bg-emerald-600 px-4 py-3 text-sm font-extrabold text-white shadow-sm">
          {batchBanner}
        </section>
      ) : null}

      {mode === "batch" && classStudents.length > 0 ? (
        <label className="flex min-h-[56px] items-center gap-3 rounded-[1.4rem] bg-white px-4 shadow-sm">
          <input
            type="checkbox"
            checked={allPresentSelected}
            onChange={toggleSelectAll}
            className="h-5 w-5 accent-[#3B0764]"
          />
          <span className="text-sm font-extrabold text-[#3B0764]">
            Select All in Class
          </span>
          <span className="ml-auto text-xs font-semibold text-muted">
            {selectedStudents.length} selected
          </span>
        </label>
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
            const waiting = isWaitingAtEntrance(student);
            const logsToday = todayClassLogs(careLogs, student.id).length;
            return (
              <article
                key={student.id}
                className={`rounded-[1.4rem] bg-white p-4 shadow-sm ${
                  mode === "batch" && selected ? "ring-2 ring-[#F97316]" : ""
                }`}
              >
                <div className="flex items-start gap-3">
                  {mode === "batch" ? (
                    <button
                      type="button"
                      onClick={() => toggleSelected(student.id)}
                      className="tap mt-1 rounded-xl p-1 text-[#3B0764]"
                      aria-label={
                        selected
                          ? `Unselect ${student.full_name}`
                          : `Select ${student.full_name}`
                      }
                    >
                      {selected ? (
                        <CheckSquare className="h-6 w-6" />
                      ) : (
                        <Square className="h-6 w-6" />
                      )}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      if (mode === "batch") {
                        toggleSelected(student.id);
                        return;
                      }
                      openIndividual(student);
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
                      {logsToday} class updates today
                    </p>
                    {mode === "individual" ? (
                      <p className="mt-2 text-xs font-bold text-[#F97316]">
                        Tap to log this student
                      </p>
                    ) : (
                      <p className="mt-2 text-xs font-bold text-[#3B0764]">
                        {selected ? "Selected for batch update" : "Tap to select"}
                      </p>
                    )}
                    {waiting ? (
                      <p className="mt-2 text-xs font-semibold text-amber-800">
                        Waiting at entrance — accept them on the Entrance tab.
                      </p>
                    ) : null}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showBatchBar ? (
        <div className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 px-3 lg:bottom-4 lg:left-64">
          <button
            type="button"
            onClick={openBatchDrawer}
            className="tap mx-auto flex w-full max-w-3xl items-center justify-center rounded-2xl bg-[#F97316] px-4 text-sm font-extrabold text-white shadow-lg"
          >
            {selectedStudents.length} Students Selected — Add Update to All
          </button>
        </div>
      ) : null}

      {drawerStudents.length > 0 ? (
        <TeacherLogDrawer
          key={drawerStudents.map((student) => student.id).join("-")}
          open
          band={drawerBand}
          students={drawerStudents}
          careLogs={careLogs}
          busy={busy}
          allowExeat={
            drawerBand === "secondary" &&
            !isPickedUp(liveActive?.custody_status || "")
          }
          onClose={() => {
            setActive(null);
            setBatchOpen(false);
          }}
          onSave={saveDraft}
          onExeat={liveActive ? () => issueExeat(liveActive) : undefined}
        />
      ) : null}
    </div>
  );
}
