"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Plus, Printer, QrCode, Trash2, Users } from "lucide-react";
import { BatchBadgePrintModal } from "@/components/BatchBadgePrintModal";
import { EmptyState } from "@/components/EmptyState";
import { LoadingState } from "@/components/LoadingState";
import { StudentBadgeModal } from "@/components/StudentBadgeModal";
import { SCAN_ACTION_LABELS } from "@/lib/constants";
import { isSelfDismissEligible } from "@/lib/class-level";
import { custodyTone } from "@/lib/custody";
import { useData } from "@/lib/data-context";
import { formatDateTime, formatNaira } from "@/lib/format";
import { tapHaptic } from "@/lib/session";
import { listAdminStudentLogs } from "@/lib/admin-client";
import { SECTIONS, type PickupPerson, type ScanLog, type Section, type Student } from "@/lib/types";

const emptyPickup = (): PickupPerson => ({
  name: "",
  phone: "",
  relationship: "",
});

export default function AdminStudentsPage() {
  const {
    ready,
    students,
    createStudent,
    updateSelfDismiss,
    updateBusTier,
    refresh,
  } = useData();
  const [badgeStudent, setBadgeStudent] = useState<Student | null>(null);
  const [batchPrintOpen, setBatchPrintOpen] = useState(false);
  const [rosterSection, setRosterSection] = useState("all");
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [section, setSection] = useState<Section>("Crèche");
  const [usesSchoolBus, setUsesSchoolBus] = useState(false);
  const [busRoute, setBusRoute] = useState("Bus A");
  const [parentName, setParentName] = useState("");
  const [parentWhatsapp, setParentWhatsapp] = useState("+234");
  const [pickups, setPickups] = useState<PickupPerson[]>([emptyPickup()]);
  const [dismissId, setDismissId] = useState<string | null>(null);
  const [tierId, setTierId] = useState<string | null>(null);
  const [queryStudent, setQueryStudent] = useState<Student | null>(null);

  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
  }, [ready, refresh]);

  const rosterSections = useMemo(
    () =>
      Array.from(new Set(students.map((student) => student.section).filter(Boolean))).sort(
        (a, b) => a.localeCompare(b),
      ),
    [students],
  );
  const rosterStudents = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return students.filter((student) => {
      const sectionOk = rosterSection === "all" || student.section === rosterSection;
      const searchOk =
        !needle ||
        student.full_name.toLowerCase().includes(needle) ||
        student.parent_name.toLowerCase().includes(needle) ||
        student.parent_whatsapp.toLowerCase().includes(needle) ||
        student.qr_code.toLowerCase().includes(needle);
      return sectionOk && searchOk;
    });
  }, [query, rosterSection, students]);

  const liveQueryStudent = queryStudent
    ? students.find((student) => student.id === queryStudent.id) || queryStudent
    : null;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    tapHaptic();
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
        bus_route: usesSchoolBus ? busRoute : undefined,
        parent_name: parentName,
        parent_whatsapp: parentWhatsapp,
        uses_school_bus: usesSchoolBus,
        authorized_pickups: pickups,
      });
      setBadgeStudent(student);
      setFullName("");
      setParentName("");
      setParentWhatsapp("+234");
      setUsesSchoolBus(false);
      setPickups([emptyPickup()]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save student");
    } finally {
      setSaving(false);
    }
  }

  if (!ready) return <LoadingState label="Loading the student roster…" />;

  return (
    <div className="space-y-4">
      <section className="rounded-[1.5rem] bg-white p-4 shadow-sm">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
          Student Roster & QR Badges
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">Students</h1>
        <p className="mt-1 text-sm text-muted">
          Search the live register, add a child, set the ParentEase bus tier, and print QR ID badges.
        </p>
      </section>

      <section className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-bold">Student Roster</h2>
          <button
            type="button"
            disabled={rosterStudents.length === 0}
            onClick={() => {
              tapHaptic();
              setBatchPrintOpen(true);
            }}
            className="tap inline-flex items-center justify-center gap-2 rounded-2xl bg-[#3B0764] px-4 text-sm font-semibold text-white disabled:opacity-60"
          >
            <Printer className="h-4 w-4" />
            Batch Print QR Badges
          </button>
        </div>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="field"
          placeholder="Search student, parent, WhatsApp, or QR code"
        />
        {students.length > 0 ? (
          <select
            value={rosterSection}
            onChange={(event) => setRosterSection(event.target.value)}
            className="field"
          >
            <option value="all">All Students</option>
            {rosterSections.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        ) : null}
        {students.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No students enrolled yet"
            copy="Add a child below or bulk-import a CSV / Excel register."
          />
        ) : rosterStudents.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No matching students"
            copy="Try another name, class, or All Students."
          />
        ) : (
          <div className="grid gap-3">
            {rosterStudents.map((student) => (
              <article key={student.id} className="rounded-[1.4rem] bg-white p-4 shadow-sm">
                <button
                  type="button"
                  onClick={() => {
                    tapHaptic();
                    setQueryStudent(student);
                  }}
                  className="tap w-full text-left"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold">{student.full_name}</h3>
                      <p className="text-sm text-muted">
                        {student.section}
                        {student.uses_school_bus && student.bus_route
                          ? ` · ${student.bus_route}`
                          : ""}
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        {student.subscription_tier} ·{" "}
                        {student.subscription_paid ? "Paid" : "Unpaid"}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold text-white ${
                        custodyTone(student.custody_status) === "coral"
                          ? "bg-[#F97316]"
                          : "bg-[#0D9488]"
                      }`}
                    >
                      {student.custody_status}
                    </span>
                  </div>
                </button>
                <p className="mt-2 text-sm">
                  Termly subscription {formatNaira(student.subscription_fee)}
                </p>
                <button
                  type="button"
                  disabled={tierId === student.id}
                  onClick={() => {
                    tapHaptic();
                    setTierId(student.id);
                    void updateBusTier(
                      student.id,
                      !student.uses_school_bus,
                      student.bus_route,
                    ).finally(() => setTierId(null));
                  }}
                  className={`tap mt-3 w-full rounded-2xl font-semibold text-white disabled:opacity-60 ${
                    student.uses_school_bus ? "bg-[#0D9488]" : "bg-[#3B0764]"
                  }`}
                >
                  {student.uses_school_bus
                    ? "Bus Tracking on · tap to switch to Standard ₦5,000"
                    : "Standard tier · tap to add Bus Tracking ₦8,000"}
                </button>
                {isSelfDismissEligible(student.section) ? (
                  <button
                    type="button"
                    disabled={dismissId === student.id}
                    onClick={() => {
                      tapHaptic();
                      setDismissId(student.id);
                      void updateSelfDismiss(student.id, !student.can_self_dismiss).finally(
                        () => setDismissId(null),
                      );
                    }}
                    className={`tap mt-3 w-full rounded-2xl font-semibold text-white disabled:opacity-60 ${
                      student.can_self_dismiss ? "bg-[#0D9488]" : "bg-[#3B0764]"
                    }`}
                  >
                    {student.can_self_dismiss
                      ? "Unescorted gate exit allowed"
                      : "Allow Unescorted Gate Exit at Closing Time"}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setBadgeStudent(student)}
                  className="tap mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#F5F3FF] font-semibold text-[#3B0764]"
                >
                  <QrCode className="h-4 w-4" />
                  Print QR ID Badge
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      <form onSubmit={onSubmit} className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm">
        <h2 className="text-lg font-bold">Add Student</h2>
        <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="field" placeholder="Student full name" />
        <select value={section} onChange={(e) => setSection(e.target.value as Section)} className="field">
          {SECTIONS.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <div className="grid gap-2">
          <BusTierToggle
            checked={usesSchoolBus}
            onChange={setUsesSchoolBus}
          />
          <input
            value={usesSchoolBus ? busRoute : ""}
            onChange={(e) => setBusRoute(e.target.value)}
            className={`field ${usesSchoolBus ? "opacity-100" : "opacity-50 pointer-events-none"}`}
            placeholder={usesSchoolBus ? "Bus route" : "Enable bus toggle to assign route"}
            disabled={!usesSchoolBus}
            tabIndex={usesSchoolBus ? 0 : -1}
            aria-disabled={!usesSchoolBus}
          />
        </div>
        <input value={parentName} onChange={(e) => setParentName(e.target.value)} className="field" placeholder="Parent name" />
        <input value={parentWhatsapp} onChange={(e) => setParentWhatsapp(e.target.value)} className="field" placeholder="0803… or +234803…" inputMode="tel" />
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Authorized Pickup Persons</p>
            <button type="button" onClick={() => setPickups((prev) => [...prev, emptyPickup()])} className="text-sm font-semibold text-[#3B0764]">
              <Plus className="inline h-4 w-4" /> Add
            </button>
          </div>
          {pickups.map((person, index) => (
            <div key={index} className="grid grid-cols-[1fr_1fr_auto] gap-2">
              <input
                value={person.name}
                onChange={(e) =>
                  setPickups((prev) =>
                    prev.map((item, i) => (i === index ? { ...item, name: e.target.value } : item)),
                  )
                }
                className="field"
                placeholder="Name"
              />
              <input
                value={person.phone}
                onChange={(e) =>
                  setPickups((prev) =>
                    prev.map((item, i) => (i === index ? { ...item, phone: e.target.value } : item)),
                  )
                }
                className="field"
                placeholder="+234..."
              />
              <button
                type="button"
                onClick={() => setPickups((prev) => prev.filter((_, i) => i !== index))}
                className="rounded-xl px-2 text-rose-600"
                aria-label="Remove pickup person"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        {formError ? <p className="text-sm text-rose-600">{formError}</p> : null}
        <button type="submit" disabled={saving} className="tap w-full rounded-2xl bg-[#3B0764] font-semibold text-white disabled:opacity-60">
          {saving ? "Saving…" : "Save Student & Generate QR"}
        </button>
      </form>

      {badgeStudent ? (
        <StudentBadgeModal student={badgeStudent} onClose={() => setBadgeStudent(null)} />
      ) : null}
      {batchPrintOpen ? (
        <BatchBadgePrintModal
          students={rosterStudents}
          onClose={() => setBatchPrintOpen(false)}
        />
      ) : null}
      {liveQueryStudent ? (
        <StudentQueryDrawer
          key={liveQueryStudent.id}
          student={liveQueryStudent}
          onClose={() => setQueryStudent(null)}
        />
      ) : null}
    </div>
  );
}

function BusTierToggle({
  checked,
  onChange,
  disabled = false,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between py-2.5 px-3 rounded-xl border border-slate-200 bg-slate-50/70">
      <span className="min-w-0 truncate text-sm font-semibold">
        School Bus & Live GPS
      </span>
      <div className="flex shrink-0 items-center gap-2">
        <span
          className={`inline-flex w-[4.5rem] items-center justify-center rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
            checked
              ? "bg-emerald-50 text-emerald-700"
              : "bg-slate-100 text-slate-600"
          }`}
        >
          {checked ? "₦8,000" : "₦5,000"}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label="School Bus & Live GPS"
          disabled={disabled}
          onClick={() => {
            tapHaptic();
            onChange(!checked);
          }}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60 ${
            checked ? "bg-emerald-500" : "bg-slate-300"
          }`}
        >
          <span
            className={`absolute top-1 left-0 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
              checked ? "translate-x-5" : "translate-x-0.5"
            }`}
          />
        </button>
      </div>
    </div>
  );
}

function StudentQueryDrawer({
  student,
  onClose,
}: {
  student: Student;
  onClose: () => void;
}) {
  const { updateBusTier } = useData();
  const [logs, setLogs] = useState<ScanLog[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [usesSchoolBus, setUsesSchoolBus] = useState(student.uses_school_bus);
  const [busRoute, setBusRoute] = useState(student.bus_route || "Bus A");
  const [savingTier, setSavingTier] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void listAdminStudentLogs(student.id)
      .then((data) => {
        if (!cancelled) setLogs(data.scanLogs);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load custody logs.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [student.id]);

  async function persistBusTier(nextUsesBus: boolean, nextRoute = busRoute) {
    setSavingTier(true);
    try {
      await updateBusTier(
        student.id,
        nextUsesBus,
        nextUsesBus ? nextRoute.trim() || "Bus A" : null,
      );
    } catch {
      setUsesSchoolBus(student.uses_school_bus);
      setBusRoute(student.bus_route || "Bus A");
    } finally {
      setSavingTier(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#3B0764]/60 p-3 lg:items-center">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-[1.5rem] bg-white p-4 shadow-md">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
              Student Details & Subscription Query
            </p>
            <h2 className="text-xl font-extrabold">{student.full_name}</h2>
            <p className="text-sm text-muted">{student.section}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="tap rounded-full px-3 text-sm font-semibold text-[#3B0764]"
          >
            Close
          </button>
        </div>

        <div className="space-y-2">
          <Detail label="Current tier" value={student.uses_school_bus ? "Bus Tracking" : "Standard"} />
          <Detail label="Subscription" value={student.subscription_tier} />
          <Detail label="Termly bill" value={formatNaira(student.subscription_fee)} />
          <Detail
            label="Payment status"
            value={student.subscription_paid ? "Paid" : "Unpaid"}
          />
          <Detail label="Parent" value={`${student.parent_name} · ${student.parent_whatsapp}`} />
        </div>

        <div className="mt-3 grid gap-2">
          <BusTierToggle
            checked={usesSchoolBus}
            disabled={savingTier}
            onChange={(next) => {
              setUsesSchoolBus(next);
              void persistBusTier(next);
            }}
          />
          <input
            value={usesSchoolBus ? busRoute : ""}
            onChange={(e) => setBusRoute(e.target.value)}
            onBlur={() => {
              if (!usesSchoolBus || savingTier) return;
              const nextRoute = busRoute.trim() || "Bus A";
              if (nextRoute === (student.bus_route || "Bus A")) return;
              void persistBusTier(true, nextRoute);
            }}
            className={`field ${usesSchoolBus ? "opacity-100" : "opacity-50 pointer-events-none"}`}
            placeholder={usesSchoolBus ? "Bus route" : "Enable bus toggle to assign route"}
            disabled={!usesSchoolBus || savingTier}
            tabIndex={usesSchoolBus ? 0 : -1}
            aria-disabled={!usesSchoolBus}
          />
        </div>

        <h3 className="mt-4 font-bold">Recent custody logs</h3>
        {error ? <p className="mt-2 text-sm text-rose-600">{error}</p> : null}
        {logs.length === 0 && !error ? (
          <p className="mt-2 rounded-2xl bg-[#F8F5FF] px-3 py-3 text-sm text-muted">
            No custody scans are stored for this child in the current retention window.
          </p>
        ) : (
          <ol className="mt-2 space-y-2">
            {logs.map((log) => (
              <li key={log.id} className="rounded-2xl bg-[#F8F5FF] px-3 py-2">
                <p className="font-semibold">{SCAN_ACTION_LABELS[log.action]}</p>
                <p className="text-sm text-muted">
                  {log.picked_up_by || "School staff"} · {formatDateTime(log.created_at)}
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-[#F8F5FF] px-3 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="font-semibold">{value}</p>
    </div>
  );
}
