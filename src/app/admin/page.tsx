"use client";

import { FormEvent, useMemo, useState } from "react";
import { ClipboardList, Plus, QrCode, Send, Trash2, Users } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { LoadingState } from "@/components/LoadingState";
import { PageHero } from "@/components/PageHero";
import { StudentBadgeModal } from "@/components/StudentBadgeModal";
import { SCAN_ACTION_LABELS } from "@/lib/constants";
import { useData } from "@/lib/data-context";
import { formatNaira, formatTime } from "@/lib/format";
import { schoolDayStats } from "@/lib/stats";
import { SECTIONS, type PickupPerson, type Section, type Student } from "@/lib/types";
import { feeReminderMessage } from "@/lib/whatsapp";

const emptyPickup = (): PickupPerson => ({
  name: "",
  phone: "",
  relationship: "",
});

const cardClass =
  "rounded-2xl border border-white/80 bg-white p-5 shadow-sm transition-all hover:shadow-md";

export default function AdminPage() {
  const { ready, students, scanLogs, careLogs, createStudent, showWhatsApp } =
    useData();
  const [badgeStudent, setBadgeStudent] = useState<Student | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [section, setSection] = useState<Section>("Crèche");
  const [busRoute, setBusRoute] = useState("");
  const [parentName, setParentName] = useState("");
  const [parentWhatsapp, setParentWhatsapp] = useState("+234");
  const [termFee, setTermFee] = useState("185000");
  const [feeBalance, setFeeBalance] = useState("185000");
  const [pickups, setPickups] = useState<PickupPerson[]>([emptyPickup()]);

  const outstanding = students.filter((student) => student.fee_balance > 0);
  const stats = useMemo(
    () => schoolDayStats(students, scanLogs, careLogs),
    [students, scanLogs, careLogs],
  );
  const studentMap = useMemo(
    () => Object.fromEntries(students.map((student) => [student.id, student])),
    [students],
  );

  const activity = useMemo(() => {
    const scans = scanLogs.map((log) => ({
      id: `scan-${log.id}`,
      at: log.created_at,
      title:
        log.student_name || studentMap[log.student_id]?.full_name || "Student",
      detail: `${SCAN_ACTION_LABELS[log.action]}${
        log.picked_up_by ? ` · ${log.picked_up_by}` : ""
      }`,
      tone: "teal" as const,
    }));
    const cares = careLogs.map((log) => ({
      id: `care-${log.id}`,
      at: log.created_at,
      title:
        log.student_name || studentMap[log.student_id]?.full_name || "Student",
      detail: log.urgent ? `URGENT · ${log.action}` : log.action,
      tone: log.urgent ? ("rose" as const) : ("amber" as const),
    }));
    return [...scans, ...cares].sort((a, b) => b.at.localeCompare(a.at));
  }, [scanLogs, careLogs, studentMap]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!fullName.trim() || !parentName.trim() || !parentWhatsapp.trim()) {
      setFormError("Student name, parent name, and WhatsApp number are required.");
      return;
    }
    setSaving(true);
    try {
      const student = await createStudent({
        full_name: fullName,
        section,
        bus_route: busRoute,
        parent_name: parentName,
        parent_whatsapp: parentWhatsapp,
        term_fee: Number(termFee) || 0,
        fee_balance: Number(feeBalance) || 0,
        authorized_pickups: pickups,
      });
      setBadgeStudent(student);
      setFullName("");
      setParentName("");
      setParentWhatsapp("+234");
      setBusRoute("");
      setPickups([emptyPickup()]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save student");
    } finally {
      setSaving(false);
    }
  }

  if (!ready) {
    return <LoadingState label="Loading the live admin dashboard…" />;
  }

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="School Proprietor & Admin"
        title="Dashboard"
        copy="Enrol a child, print a QR badge, and follow today’s gate and care activity."
        stats={[
          { label: "Checked In", value: String(stats.checkedIn), accent: "teal" },
          { label: "Pending Pickups", value: String(stats.pendingPickups), accent: "amber" },
          { label: "Crèche Logs", value: String(stats.crecheLogs), accent: "amber" },
          { label: "Fee Recovery", value: `${stats.feeRecovery}%`, accent: "indigo" },
        ]}
      />

      <section className="grid grid-cols-3 gap-3">
        <Stat label="Students" value={String(students.length)} tone="indigo" />
        <Stat label="Scans today" value={String(scanLogs.length)} tone="teal" />
        <Stat label="Fees due" value={String(outstanding.length)} tone="rose" />
      </section>

      <form onSubmit={onSubmit} className={`space-y-3 ${cardClass}`}>
        <h2 className="text-lg font-bold">Add Student</h2>
        <Field label="Student Full Name">
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="field"
            placeholder="Adaeze Okonkwo"
          />
        </Field>
        <Field label="Section / Class">
          <select
            value={section}
            onChange={(e) => setSection(e.target.value as Section)}
            className="field"
          >
            {SECTIONS.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </Field>
        <Field label="Bus Route (optional)">
          <input
            value={busRoute}
            onChange={(e) => setBusRoute(e.target.value)}
            className="field"
            placeholder="Lekki Phase 1"
          />
        </Field>
        <Field label="Parent Name">
          <input
            value={parentName}
            onChange={(e) => setParentName(e.target.value)}
            className="field"
            placeholder="Ngozi Okonkwo"
          />
        </Field>
        <Field label="Parent WhatsApp Number">
          <input
            value={parentWhatsapp}
            onChange={(e) => setParentWhatsapp(e.target.value)}
            className="field"
            placeholder="+2348012345678"
            inputMode="tel"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Termly School Fee (₦)">
            <input
              value={termFee}
              onChange={(e) => setTermFee(e.target.value)}
              className="field"
              inputMode="numeric"
            />
          </Field>
          <Field label="Fee Balance Remaining (₦)">
            <input
              value={feeBalance}
              onChange={(e) => setFeeBalance(e.target.value)}
              className="field"
              inputMode="numeric"
            />
          </Field>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Authorized Pickup Persons</p>
            <button
              type="button"
              onClick={() => setPickups((prev) => [...prev, emptyPickup()])}
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#4C1D95]"
            >
              <Plus className="h-4 w-4" /> Add
            </button>
          </div>
          {pickups.map((person, index) => (
            <div key={index} className="grid grid-cols-[1fr_1fr_auto] gap-2">
              <input
                value={person.name}
                onChange={(e) =>
                  setPickups((prev) =>
                    prev.map((item, i) =>
                      i === index ? { ...item, name: e.target.value } : item,
                    ),
                  )
                }
                className="field"
                placeholder="Name"
              />
              <input
                value={person.phone}
                onChange={(e) =>
                  setPickups((prev) =>
                    prev.map((item, i) =>
                      i === index ? { ...item, phone: e.target.value } : item,
                    ),
                  )
                }
                className="field"
                placeholder="+234..."
              />
              <button
                type="button"
                onClick={() =>
                  setPickups((prev) => prev.filter((_, i) => i !== index))
                }
                className="rounded-xl px-2 text-rose-600"
                aria-label="Remove pickup person"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        {formError ? <p className="text-sm text-rose-600">{formError}</p> : null}

        <button
          type="submit"
          disabled={saving}
          className="h-12 w-full rounded-2xl bg-[#4C1D95] text-base font-semibold text-white shadow-sm transition-all hover:bg-[#2E1065] hover:shadow-md disabled:opacity-60"
        >
          {saving ? "Saving to Supabase…" : "Save Student & Generate QR"}
        </button>
      </form>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Student Register</h2>
        {students.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No students enrolled yet"
            copy="Add a child above to generate a printable QR ID badge."
          />
        ) : (
          students.map((student) => (
            <article key={student.id} className={cardClass}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h3 className="font-bold">{student.full_name}</h3>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="inline-flex rounded-full bg-[#4C1D95] px-2.5 py-0.5 text-xs font-semibold text-white">
                      {student.section}
                    </span>
                    {student.bus_route ? (
                      <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
                        {student.bus_route}
                      </span>
                    ) : null}
                    {student.fee_balance > 0 ? (
                      <span className="inline-flex rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                        Fees due
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                        Fees cleared
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm">
                    Term fee {formatNaira(student.term_fee)} · Balance{" "}
                    {formatNaira(student.fee_balance)}
                  </p>
                  {student.authorized_pickups.length ? (
                    <p className="mt-1 text-sm text-muted">
                      Pickup:{" "}
                      {student.authorized_pickups
                        .map((person) => person.name)
                        .join(", ")}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => setBadgeStudent(student)}
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-plum-soft px-3 text-sm font-semibold text-[#4C1D95] shadow-sm transition-all hover:bg-[#4C1D95] hover:text-white hover:shadow-md"
                >
                  <QrCode className="h-4 w-4" />
                  Print ID Badge
                </button>
              </div>
            </article>
          ))
        )}
      </section>

      <section className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50 p-5 shadow-sm transition-all hover:shadow-md">
        <h2 className="text-lg font-bold text-rose-950">Outstanding Fees</h2>
        {outstanding.length === 0 ? (
          <p className="text-sm text-rose-800">All term fees are cleared.</p>
        ) : (
          outstanding.map((student) => (
            <div
              key={student.id}
              className="flex items-center justify-between gap-3 border-b border-rose-100 py-3 last:border-0"
            >
              <div>
                <p className="font-semibold text-rose-950">{student.full_name}</p>
                <p className="text-sm text-rose-800">
                  {student.parent_name} · {formatNaira(student.fee_balance)}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  showWhatsApp({
                    toName: student.parent_name,
                    toPhone: student.parent_whatsapp,
                    title: "Fee Reminder",
                    message: feeReminderMessage(student),
                  })
                }
                className="inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl bg-[#0D9488] px-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-teal-700 hover:shadow-md"
              >
                <Send className="h-4 w-4" />
                Send Fee Reminder
              </button>
            </div>
          ))
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Live Activity Feed</h2>
        {activity.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No activity yet today"
            copy="Gate, bus, and care logs will appear here as they happen."
          />
        ) : (
          activity.map((item) => (
            <article
              key={item.id}
              className={`flex items-start justify-between gap-3 rounded-2xl border p-5 shadow-sm transition-all hover:shadow-md ${
                item.tone === "rose"
                  ? "border-rose-200 bg-rose-50 text-rose-950"
                  : item.tone === "amber"
                    ? "border-orange-200 bg-orange-50 text-orange-950"
                    : "border-teal-200 bg-teal-50 text-teal-900"
              }`}
            >
              <div>
                <p className="font-semibold">{item.title}</p>
                <span
                  className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    item.tone === "rose"
                      ? "bg-rose-600 text-white"
                      : item.tone === "amber"
                        ? "bg-[#F97316] text-white"
                        : "bg-[#0D9488] text-white"
                  }`}
                >
                  {item.detail}
                </span>
              </div>
              <span className="text-xs font-semibold text-muted">
                {formatTime(item.at)}
              </span>
            </article>
          ))
        )}
      </section>

      {badgeStudent ? (
        <StudentBadgeModal
          student={badgeStudent}
          onClose={() => setBadgeStudent(null)}
        />
      ) : null}
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "indigo" | "teal" | "rose";
}) {
  const tones = {
    indigo: "border-indigo-200 bg-indigo-50 text-indigo-900",
    teal: "border-teal-200 bg-teal-50 text-teal-900",
    rose: "border-rose-200 bg-rose-50 text-rose-900",
  };
  return (
    <div className={`rounded-2xl border p-4 text-center shadow-sm ${tones[tone]}`}>
      <p className="text-xl font-extrabold">{value}</p>
      <p className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
        {label}
      </p>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-semibold text-ink">{label}</span>
      {children}
    </label>
  );
}
