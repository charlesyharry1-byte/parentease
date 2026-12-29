"use client";

import { useMemo, useState } from "react";
import { GraduationCap, HeartPulse, Send } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { LoadingState } from "@/components/LoadingState";
import { PageHero } from "@/components/PageHero";
import { CARE_PRESETS } from "@/lib/constants";
import { useData } from "@/lib/data-context";
import { listStudentCareLogs } from "@/lib/store";
import { schoolDayStats } from "@/lib/stats";
import { CARE_SECTIONS, type CareCategory, type Student } from "@/lib/types";
import {
  careUpdateMessage,
  endOfDayDigestMessage,
  sickBayAlertMessage,
} from "@/lib/whatsapp";

export default function TeacherPage() {
  const { ready, students, scanLogs, careLogs, recordCare, showWhatsApp, notify } =
    useData();
  const [active, setActive] = useState<Student | null>(null);
  const [temperature, setTemperature] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const careStudents = useMemo(
    () => students.filter((student) => CARE_SECTIONS.includes(student.section)),
    [students],
  );
  const stats = useMemo(
    () => schoolDayStats(students, scanLogs, careLogs),
    [students, scanLogs, careLogs],
  );

  const todayCount = (studentId: string) =>
    careLogs.filter((log) => log.student_id === studentId).length;

  async function logPreset(student: Student, category: CareCategory, action: string) {
    setBusy(true);
    try {
      const log = await recordCare({
        student_id: student.id,
        category,
        action,
      });
      showWhatsApp({
        toName: student.parent_name,
        toPhone: student.parent_whatsapp,
        title: "Care Update",
        message: careUpdateMessage(student, action, log.created_at),
      });
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setBusy(false);
    }
  }

  async function logHealth(student: Student, urgent: boolean) {
    const tempValue = temperature ? Number(temperature) : null;
    setBusy(true);
    try {
      const action = urgent
        ? "Urgent Sick-Bay Alert"
        : tempValue != null
          ? `Health check · ${tempValue.toFixed(1)}°C`
          : "Health note";
      const log = await recordCare({
        student_id: student.id,
        category: "health",
        action,
        temperature: tempValue,
        note: note.trim() || null,
        urgent,
      });
      if (urgent) {
        showWhatsApp({
          toName: student.parent_name,
          toPhone: student.parent_whatsapp,
          title: "Urgent Sick-Bay Alert",
          message: sickBayAlertMessage(
            student,
            tempValue,
            note.trim(),
            log.created_at,
          ),
        });
      }
      setTemperature("");
      setNote("");
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setBusy(false);
    }
  }

  async function sendDigest(student: Student) {
    setBusy(true);
    try {
      const logs = await listStudentCareLogs(student.id);
      showWhatsApp({
        toName: student.parent_name,
        toPhone: student.parent_whatsapp,
        title: "End-of-Day Digest",
        message: endOfDayDigestMessage(student, logs),
      });
    } catch (err) {
      notify(
        err instanceof Error
          ? err.message
          : "Could not load today’s care digest.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!ready) {
    return <LoadingState label="Loading crèche and lower-class students…" />;
  }

  return (
    <div className="space-y-4">
      <PageHero
        eyebrow="Crèche & Lower-Class Caregiver"
        title="Daily Care Log"
        copy="Tap a child, then use one-tap presets. No long typing needed."
        stats={[
          { label: "Care Children", value: String(careStudents.length), accent: "amber" },
          { label: "Crèche Logs", value: String(stats.crecheLogs), accent: "amber" },
          { label: "Urgent Alerts", value: String(stats.urgentAlerts), accent: "rose" },
          { label: "Checked In", value: String(stats.checkedIn), accent: "teal" },
        ]}
      />

      {careStudents.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No crèche or lower-class children"
          copy="Enrol a Crèche, Nursery, or Lower Primary student from the admin dashboard."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {careStudents.map((student) => (
            <article
              key={student.id}
              className="rounded-2xl border border-orange-200 bg-orange-50 p-5 text-orange-950 shadow-sm transition-all hover:shadow-md"
            >
              <button
                type="button"
                onClick={() => setActive(student)}
                className="w-full text-left"
              >
                <p className="text-xl font-extrabold">{student.full_name}</p>
                <span className="mt-2 inline-flex rounded-full bg-[#4C1D95] px-2.5 py-0.5 text-xs font-semibold text-white">
                  {student.section}
                </span>
                <p className="mt-3 inline-flex rounded-full bg-[#F97316] px-2.5 py-0.5 text-xs font-semibold text-white">
                  {todayCount(student.id)} care updates today
                </p>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void sendDigest(student)}
                className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#0D9488] text-sm font-semibold text-white shadow-sm transition-all hover:bg-teal-700 hover:shadow-md disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                Send End-of-Day WhatsApp Digest
              </button>
            </article>
          ))}
        </div>
      )}

      {active ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#2E1065]/60 p-3 sm:items-center">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-orange-200 bg-white p-5 shadow-md">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold">{active.full_name}</h2>
                <span className="mt-1 inline-flex rounded-full bg-[#4C1D95] px-2.5 py-0.5 text-xs font-semibold text-white">
                  {active.section}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActive(null)}
                className="rounded-full px-3 py-2 text-sm font-semibold text-[#4C1D95] transition hover:bg-orange-50"
              >
                Close
              </button>
            </div>

            <PresetGroup
              title="Feeding"
              tone="bg-[#F97316] text-white"
              items={CARE_PRESETS.feeding}
              disabled={busy}
              onPick={(action) => void logPreset(active, "feeding", action)}
            />
            <PresetGroup
              title="Nap & Hygiene"
              tone="bg-orange-100 text-orange-950"
              items={CARE_PRESETS.nap_hygiene}
              disabled={busy}
              onPick={(action) => void logPreset(active, "nap_hygiene", action)}
            />
            <PresetGroup
              title="Mood & Learning"
              tone="bg-teal-50 text-teal-900"
              items={CARE_PRESETS.mood_learning}
              disabled={busy}
              onPick={(action) => void logPreset(active, "mood_learning", action)}
            />

            <section className="mt-4 space-y-2 rounded-2xl border border-rose-200 bg-rose-50 p-3">
              <h3 className="flex items-center gap-2 font-bold text-rose-700">
                <HeartPulse className="h-4 w-4" />
                Sick-Bay / Health
              </h3>
              <input
                value={temperature}
                onChange={(e) => setTemperature(e.target.value)}
                inputMode="decimal"
                placeholder="Temperature (°C)"
                className="h-12 w-full rounded-2xl border border-rose-200 bg-white px-3 focus:outline-none focus:ring-2 focus:ring-purple-600"
              />
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Short note"
                className="h-12 w-full rounded-2xl border border-rose-200 bg-white px-3 focus:outline-none focus:ring-2 focus:ring-purple-600"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void logHealth(active, false)}
                className="h-12 w-full rounded-2xl bg-white font-semibold text-rose-700 shadow-sm transition-all hover:bg-rose-100 disabled:opacity-60"
              >
                {busy ? "Saving health note…" : "Save Health Note"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void logHealth(active, true)}
                className="h-14 w-full rounded-2xl bg-rose-600 text-base font-bold text-white shadow-sm transition-all hover:bg-rose-700 hover:shadow-md disabled:opacity-60"
              >
                {busy ? "Sending sick-bay alert…" : "Urgent Sick-Bay Alert"}
              </button>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function PresetGroup({
  title,
  tone,
  items,
  disabled,
  onPick,
}: {
  title: string;
  tone: string;
  items: { label: string; action: string }[];
  disabled: boolean;
  onPick: (action: string) => void;
}) {
  return (
    <section className="mt-4">
      <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">
        {title}
      </h3>
      <div className="grid grid-cols-2 gap-2">
        {items.map((item) => (
          <button
            key={item.action}
            type="button"
            disabled={disabled}
            onClick={() => onPick(item.action)}
            className={`h-14 rounded-2xl px-2 text-sm font-bold shadow-sm transition-all hover:shadow-md disabled:opacity-60 ${tone}`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </section>
  );
}
