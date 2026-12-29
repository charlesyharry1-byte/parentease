"use client";

import { useMemo, useState } from "react";
import { GraduationCap, HeartPulse, Send } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { LoadingState } from "@/components/LoadingState";
import { RequireRole } from "@/components/RequireRole";
import { CUSTODY } from "@/lib/constants";
import { useAuth } from "@/lib/auth-context";
import { useData } from "@/lib/data-context";
import { tapHaptic } from "@/lib/session";
import { listStudentCareLogs } from "@/lib/store";
import { CARE_SECTIONS, type Student } from "@/lib/types";
import {
  careUpdateMessage,
  endOfDayDigestMessage,
  sickBayAlertMessage,
} from "@/lib/whatsapp";

export default function TeacherPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <TeacherModule />
    </RequireRole>
  );
}

function TeacherModule() {
  const { session } = useAuth();
  const { ready, students, careLogs, recordCare, recordCustody, showWhatsApp, notify } =
    useData();
  const [active, setActive] = useState<Student | null>(null);
  const [bottleMl, setBottleMl] = useState("120");
  const [appetite, setAppetite] = useState("Good");
  const [napStart, setNapStart] = useState("");
  const [napWake, setNapWake] = useState("");
  const [sleepQuality, setSleepQuality] = useState("Settled");
  const [temperature, setTemperature] = useState("");
  const [urgent, setUrgent] = useState(false);
  const [busy, setBusy] = useState(false);

  const careStudents = useMemo(
    () => students.filter((student) => CARE_SECTIONS.includes(student.section)),
    [students],
  );

  const todayCount = (studentId: string) =>
    careLogs.filter((log) => log.student_id === studentId && log.category !== "digest")
      .length;
  const liveActive = active
    ? students.find((student) => student.id === active.id) || active
    : null;

  async function receiveInClass(student: Student) {
    if (
      student.custody_status === CUSTODY.inClass ||
      student.custody_status.toLowerCase().includes("picked up")
    ) {
      return;
    }
    await recordCustody({
      student_id: student.id,
      action: "class_received",
      status: CUSTODY.inClass,
      holder: session?.name || "Class Teacher",
    });
  }

  async function logCare(
    student: Student,
    category: "feeding" | "nap_hygiene" | "mood_learning" | "health",
    action: string,
    extra?: { temperature?: number | null; urgent?: boolean },
  ) {
    tapHaptic();
    setBusy(true);
    try {
      await receiveInClass(student);
      const log = await recordCare({
        student_id: student.id,
        category,
        action,
        temperature: extra?.temperature,
        urgent: extra?.urgent,
        logged_by: session?.name || "Class Teacher",
      });
      if (extra?.urgent) {
        showWhatsApp({
          toName: student.parent_name,
          toPhone: student.parent_whatsapp,
          title: "Urgent Sick-Bay Alert",
          message: sickBayAlertMessage(
            student,
            extra.temperature ?? null,
            action,
            log.created_at,
          ),
        });
      } else {
        showWhatsApp({
          toName: student.parent_name,
          toPhone: student.parent_whatsapp,
          title: "Care Update",
          message: careUpdateMessage(student, action, log.created_at),
        });
      }
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setBusy(false);
    }
  }

  async function sendDigest(student: Student) {
    tapHaptic();
    setBusy(true);
    try {
      const logs = await listStudentCareLogs(student.id);
      const message = endOfDayDigestMessage(student, logs);
      await recordCare({
        student_id: student.id,
        category: "digest",
        action: "Daily care digest sent",
        logged_by: session?.name || "Class Teacher",
      });
      showWhatsApp({
        toName: student.parent_name,
        toPhone: student.parent_whatsapp,
        title: "Daily Care Digest",
        message,
      });
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not compile today’s care digest.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <LoadingState label="Loading crèche and lower-class students…" />;

  return (
    <div className="space-y-4">
      <section className="rounded-[1.5rem] bg-gradient-to-br from-[#F97316] to-[#3B0764] p-4 text-white shadow-md">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">
          Crèche & Early Years
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">Live care desk</h1>
        <p className="mt-1 text-sm text-white/80">
          One-tap feeding, nap, hygiene, and sick-bay logs.
        </p>
      </section>

      {careStudents.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No crèche or lower-class children"
          copy="Ask admin to enrol a Crèche, Nursery, or Lower Primary student."
        />
      ) : (
        <div className="space-y-3">
          {careStudents.map((student) => (
            <article key={student.id} className="rounded-[1.4rem] bg-white p-4 shadow-sm">
              <button
                type="button"
                onClick={() => {
                  tapHaptic();
                  setActive(student);
                  void receiveInClass(student);
                }}
                className="tap w-full text-left"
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
                  {todayCount(student.id)} care updates today
                </p>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void sendDigest(student)}
                className="tap mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0D9488] text-sm font-semibold text-white disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                Compile & Send Daily Care Digest
              </button>
            </article>
          ))}
        </div>
      )}

      {liveActive ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#3B0764]/60 p-3">
          <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-[1.5rem] bg-white p-4 shadow-md">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold">{liveActive.full_name}</h2>
                <p className="text-sm text-muted">{liveActive.custody_status}</p>
              </div>
              <button
                type="button"
                onClick={() => setActive(null)}
                className="tap rounded-full px-3 text-sm font-semibold text-[#3B0764]"
              >
                Close
              </button>
            </div>

            <section className="space-y-2">
              <h3 className="text-sm font-bold uppercase tracking-wide text-muted">Feeding</h3>
              <input
                value={bottleMl}
                onChange={(e) => setBottleMl(e.target.value)}
                className="field"
                inputMode="numeric"
                placeholder="Bottle / milk (ml)"
              />
              <div className="grid grid-cols-2 gap-2">
                <Quick
                  label={`Bottle ${bottleMl || "0"} ml`}
                  disabled={busy}
                  onClick={() =>
                    void logCare(liveActive, "feeding", `Bottle/Milk ${bottleMl || "0"} ml`)
                  }
                />
                <Quick
                  label="Breakfast"
                  disabled={busy}
                  onClick={() => void logCare(liveActive, "feeding", "Breakfast eaten")}
                />
                <Quick
                  label="Lunch"
                  disabled={busy}
                  onClick={() => void logCare(liveActive, "feeding", "Lunch eaten")}
                />
                <Quick
                  label="Water Intake"
                  disabled={busy}
                  onClick={() => void logCare(liveActive, "feeding", "Water intake logged")}
                />
              </div>
              <select
                value={appetite}
                onChange={(e) => setAppetite(e.target.value)}
                className="field"
              >
                <option>Good</option>
                <option>Fair</option>
                <option>Low</option>
              </select>
              <Quick
                label={`Log appetite: ${appetite}`}
                disabled={busy}
                  onClick={() => void logCare(liveActive, "feeding", `Appetite: ${appetite}`)}
              />
            </section>

            <section className="mt-4 space-y-2">
              <h3 className="text-sm font-bold uppercase tracking-wide text-muted">
                Sleep & Nap
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="time"
                  value={napStart}
                  onChange={(e) => setNapStart(e.target.value)}
                  className="field"
                />
                <input
                  type="time"
                  value={napWake}
                  onChange={(e) => setNapWake(e.target.value)}
                  className="field"
                />
              </div>
              <select
                value={sleepQuality}
                onChange={(e) => setSleepQuality(e.target.value)}
                className="field"
              >
                <option>Settled</option>
                <option>Restless</option>
                <option>Short nap</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <Quick
                  label="Nap Start"
                  disabled={busy}
                  onClick={() =>
                    void logCare(
                      liveActive,
                      "nap_hygiene",
                      `Nap started${napStart ? ` at ${napStart}` : ""}`,
                    )
                  }
                />
                <Quick
                  label="Nap Wake"
                  disabled={busy}
                  onClick={() =>
                    void logCare(
                      liveActive,
                      "nap_hygiene",
                      `Woke from nap${napWake ? ` at ${napWake}` : ""} · ${sleepQuality}`,
                    )
                  }
                />
              </div>
            </section>

            <section className="mt-4 space-y-2">
              <h3 className="text-sm font-bold uppercase tracking-wide text-muted">
                Diaper / Hygiene
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <Quick
                  label="Wet Diaper"
                  disabled={busy}
                  onClick={() => void logCare(liveActive, "nap_hygiene", "Wet diaper changed")}
                />
                <Quick
                  label="Soiled Diaper"
                  disabled={busy}
                  onClick={() => void logCare(liveActive, "nap_hygiene", "Soiled diaper changed")}
                />
                <Quick
                  label="Potty Check"
                  disabled={busy}
                  onClick={() => void logCare(liveActive, "nap_hygiene", "Potty check")}
                />
                <Quick
                  label="Cream Applied"
                  disabled={busy}
                  onClick={() => void logCare(liveActive, "nap_hygiene", "Barrier cream applied")}
                />
              </div>
            </section>

            <section className="mt-4 space-y-2 rounded-2xl border border-rose-200 bg-rose-50 p-3">
              <h3 className="flex items-center gap-2 font-bold text-rose-700">
                <HeartPulse className="h-4 w-4" />
                Mood & Wellness / Sick-Bay
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <Quick
                  label="Happy / Playful"
                  disabled={busy}
                  onClick={() => void logCare(liveActive, "mood_learning", "Happy and playful")}
                />
                <Quick
                  label="Fussy"
                  disabled={busy}
                  onClick={() => void logCare(liveActive, "mood_learning", "Fussy / unsettled")}
                />
              </div>
              <input
                value={temperature}
                onChange={(e) => setTemperature(e.target.value)}
                inputMode="decimal"
                placeholder="Temperature (°C)"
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
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  const tempValue = temperature ? Number(temperature) : null;
                  void logCare(
                    liveActive,
                    "health",
                    urgent
                      ? "Urgent Sick-Bay Alert"
                      : tempValue != null
                        ? `Temperature check · ${tempValue.toFixed(1)}°C`
                        : "Wellness check",
                    { temperature: tempValue, urgent },
                  );
                }}
                className={`tap w-full rounded-2xl font-bold text-white ${
                  urgent ? "bg-rose-600" : "bg-[#3B0764]"
                }`}
              >
                {urgent ? "Send Sick-Bay Alert" : "Save Wellness Check"}
              </button>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Quick({
  label,
  disabled,
  onClick,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="tap rounded-2xl bg-[#F97316] px-2 text-sm font-bold text-white disabled:opacity-60"
    >
      {label}
    </button>
  );
}
