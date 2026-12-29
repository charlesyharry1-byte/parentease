"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Building2, Plus, Printer, QrCode, Send, Trash2, Users } from "lucide-react";
import { BatchBadgePrintModal } from "@/components/BatchBadgePrintModal";
import { BulkStudentImport } from "@/components/BulkStudentImport";
import { EmptyState } from "@/components/EmptyState";
import { LoadingState } from "@/components/LoadingState";
import { RequireRole } from "@/components/RequireRole";
import { StudentBadgeModal } from "@/components/StudentBadgeModal";
import { isSelfDismissEligible } from "@/lib/class-level";
import { SCAN_ACTION_LABELS, STAFF_ROLES } from "@/lib/constants";
import { custodyTone } from "@/lib/custody";
import { useData } from "@/lib/data-context";
import { formatNaira, formatTime } from "@/lib/format";
import { tapHaptic } from "@/lib/session";
import { schoolDayStats } from "@/lib/stats";
import {
  SECTIONS,
  type PickupPerson,
  type Section,
  type StaffRole,
  type Student,
} from "@/lib/types";
import { feeReminderMessage } from "@/lib/whatsapp";

const emptyPickup = (): PickupPerson => ({
  name: "",
  phone: "",
  relationship: "",
});

export default function AdminPage() {
  return (
    <RequireRole roles={["admin"]}>
      <AdminModule />
    </RequireRole>
  );
}

function AdminModule() {
  const {
    ready,
    students,
    scanLogs,
    careLogs,
    staff,
    schoolProfile,
    createStudent,
    createStaff,
    removeStaff,
    updateSelfDismiss,
    updateSchoolProfile,
    showWhatsApp,
    refresh,
  } = useData();
  const [badgeStudent, setBadgeStudent] = useState<Student | null>(null);
  const [batchPrintOpen, setBatchPrintOpen] = useState(false);
  const [rosterSection, setRosterSection] = useState("all");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [section, setSection] = useState<Section>("Crèche");
  const [busRoute, setBusRoute] = useState("Bus A");
  const [parentName, setParentName] = useState("");
  const [parentWhatsapp, setParentWhatsapp] = useState("+234");
  const [termFee, setTermFee] = useState("185000");
  const [feeBalance, setFeeBalance] = useState("185000");
  const [pickups, setPickups] = useState<PickupPerson[]>([emptyPickup()]);
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPhone, setStaffPhone] = useState("");
  const [staffPin, setStaffPin] = useState("");
  const [staffRole, setStaffRole] = useState<StaffRole>("driver");
  const [staffRoute, setStaffRoute] = useState("Bus A");
  const [dismissId, setDismissId] = useState<string | null>(null);
  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
  }, [ready, refresh]);

  const outstanding = students.filter((student) => student.fee_balance > 0);
  const rosterSections = useMemo(
    () =>
      Array.from(new Set(students.map((student) => student.section).filter(Boolean))).sort(
        (a, b) => a.localeCompare(b),
      ),
    [students],
  );
  const rosterStudents = useMemo(
    () =>
      rosterSection === "all"
        ? students
        : students.filter((student) => student.section === rosterSection),
    [rosterSection, students],
  );
  const stats = useMemo(
    () => schoolDayStats(students, scanLogs, careLogs),
    [students, scanLogs, careLogs],
  );
  const custodyTimeline = useMemo(
    () =>
      [...scanLogs]
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 12)
        .map((log) => ({
          ...log,
          studentName:
            students.find((student) => student.id === log.student_id)?.full_name ||
            "Student",
        })),
    [scanLogs, students],
  );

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
      setPickups([emptyPickup()]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save student");
    } finally {
      setSaving(false);
    }
  }

  async function onStaffSubmit(event: FormEvent) {
    event.preventDefault();
    tapHaptic();
    if (!staffName.trim() || staffPin.trim().length !== 4) {
      setFormError("Staff name and a 4-digit PIN are required.");
      return;
    }
    setSaving(true);
    try {
      await createStaff({
        full_name: staffName,
        email: staffEmail,
        phone: staffPhone,
        pin: staffPin,
        role: staffRole,
        bus_route: staffRole === "driver" ? staffRoute : undefined,
      });
      setStaffName("");
      setStaffEmail("");
      setStaffPhone("");
      setStaffPin("");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save staff account");
    } finally {
      setSaving(false);
    }
  }

  if (!ready) return <LoadingState label="Loading the live admin dashboard…" />;

  return (
    <div className="space-y-4 lg:space-y-6">
      <section className="rounded-[1.5rem] bg-gradient-to-br from-[#3B0764] to-[#4C1D95] p-4 text-white shadow-md lg:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">
          Admin Control Center
        </p>
        <h1 className="mt-1 text-2xl font-extrabold lg:text-3xl">{schoolProfile.school_name}</h1>
        <p className="mt-1 text-sm text-white/80">
          {schoolProfile.neighborhood || "Whole-school live desk"}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <Stat label="In transit" value={String(stats.inTransit)} />
          <Stat label="At school" value={String(stats.checkedIn)} />
          <Stat label="Pending pickup" value={String(stats.pendingPickups)} />
          <Stat label="Fee recovery" value={`${stats.feeRecovery}%`} />
        </div>
      </section>

      <SchoolProfileForm
        key={`${schoolProfile.school_name}|${schoolProfile.neighborhood}`}
        schoolName={schoolProfile.school_name}
        neighborhood={schoolProfile.neighborhood}
        onSave={updateSchoolProfile}
      />

      <BulkStudentImport />

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
      <section className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-bold">Student Roster</h2>
          <button
            type="button"
            disabled={students.length === 0}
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
            title="No students in this class"
            copy="Choose another class or All Students to see the roster."
          />
        ) : (
          <div className="grid gap-3">
          {rosterStudents.map((student) => (
            <article key={student.id} className="rounded-[1.4rem] bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold">{student.full_name}</h3>
                  <p className="text-sm text-muted">
                    {student.section}
                    {student.bus_route ? ` · ${student.bus_route}` : ""}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {student.last_custody_holder || "Parent / Home"}
                    {student.last_custody_at ? ` · ${formatTime(student.last_custody_at)}` : ""}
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
              <p className="mt-2 text-sm">
                Fees {formatNaira(student.fee_balance)} remaining
              </p>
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

      <section className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm lg:sticky lg:top-28 lg:self-start">
        <h2 className="text-lg font-bold">Live Custody Timeline</h2>
        {custodyTimeline.length === 0 ? (
          <p className="rounded-2xl bg-[#F8F5FF] px-3 py-3 text-sm text-muted">
            No bus, gate, or pickup scans yet today.
          </p>
        ) : (
          <ol className="space-y-2">
            {custodyTimeline.map((log) => (
              <li key={log.id} className="rounded-2xl bg-[#F8F5FF] px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold">{log.studentName}</p>
                  <span className="text-xs text-muted">{formatTime(log.created_at)}</span>
                </div>
                <p className="mt-1 text-sm text-muted">
                  {SCAN_ACTION_LABELS[log.action]}
                  {log.picked_up_by ? ` · ${log.picked_up_by}` : ""}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
      <form id="students" onSubmit={onSubmit} className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm">
        <h2 className="text-lg font-bold">Add Student</h2>
        <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="field" placeholder="Student full name" />
        <select value={section} onChange={(e) => setSection(e.target.value as Section)} className="field">
          {SECTIONS.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <input value={busRoute} onChange={(e) => setBusRoute(e.target.value)} className="field" placeholder="Bus route" />
        <input value={parentName} onChange={(e) => setParentName(e.target.value)} className="field" placeholder="Parent name" />
        <input value={parentWhatsapp} onChange={(e) => setParentWhatsapp(e.target.value)} className="field" placeholder="+2348012345678" inputMode="tel" />
        <div className="grid grid-cols-2 gap-2">
          <input value={termFee} onChange={(e) => setTermFee(e.target.value)} className="field" inputMode="numeric" placeholder="Term fee" />
          <input value={feeBalance} onChange={(e) => setFeeBalance(e.target.value)} className="field" inputMode="numeric" placeholder="Fee balance" />
        </div>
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

      <form id="staff" onSubmit={onStaffSubmit} className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm">
        <h2 className="text-lg font-bold">Staff Accounts</h2>
        <input value={staffName} onChange={(e) => setStaffName(e.target.value)} className="field" placeholder="Staff full name" />
        <input value={staffEmail} onChange={(e) => setStaffEmail(e.target.value)} className="field" placeholder="Email" />
        <input value={staffPhone} onChange={(e) => setStaffPhone(e.target.value)} className="field" placeholder="Phone" inputMode="tel" />
        <select value={staffRole} onChange={(e) => setStaffRole(e.target.value as StaffRole)} className="field">
          {STAFF_ROLES.map((item) => (
            <option key={item.role} value={item.role}>
              {item.label}
            </option>
          ))}
        </select>
        {staffRole === "driver" ? (
          <input value={staffRoute} onChange={(e) => setStaffRoute(e.target.value)} className="field" placeholder="Bus route" />
        ) : null}
        <input
          value={staffPin}
          onChange={(e) => setStaffPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
          className="field"
          placeholder="4-digit PIN"
          inputMode="numeric"
        />
        <button type="submit" disabled={saving} className="tap w-full rounded-2xl bg-[#0D9488] font-semibold text-white disabled:opacity-60">
          Create Staff Account
        </button>
        <div className="space-y-2">
          {staff.map((account) => (
            <div key={account.id} className="flex items-center justify-between gap-3 rounded-2xl bg-[#F8F5FF] px-3 py-3">
              <div>
                <p className="font-semibold">{account.full_name}</p>
                <p className="text-xs text-muted">
                  {account.role} · {account.email || account.phone}
                </p>
              </div>
              {account.id.startsWith("demo-") ? null : (
                <button type="button" onClick={() => void removeStaff(account.id)} className="text-rose-600" aria-label="Remove staff">
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </form>

      </div>

      <section className="space-y-3 rounded-[1.5rem] bg-rose-50 p-4">
        <h2 className="text-lg font-bold text-rose-950">Outstanding Fees</h2>
        {outstanding.length === 0 ? (
          <p className="text-sm text-rose-800">All term fees are cleared.</p>
        ) : (
          outstanding.map((student) => (
            <div key={student.id} className="flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold">{student.full_name}</p>
                <p className="text-sm">{formatNaira(student.fee_balance)}</p>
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
                className="tap inline-flex items-center gap-2 rounded-2xl bg-[#0D9488] px-3 text-sm font-semibold text-white"
              >
                <Send className="h-4 w-4" />
                Remind
              </button>
            </div>
          ))
        )}
      </section>

      {badgeStudent ? (
        <StudentBadgeModal student={badgeStudent} onClose={() => setBadgeStudent(null)} />
      ) : null}
      {batchPrintOpen ? (
        <BatchBadgePrintModal
          students={rosterSection === "all" ? students : rosterStudents}
          onClose={() => setBatchPrintOpen(false)}
        />
      ) : null}
    </div>
  );
}

function SchoolProfileForm({
  schoolName,
  neighborhood,
  onSave,
}: {
  schoolName: string;
  neighborhood: string;
  onSave: (input: { school_name: string; neighborhood: string }) => Promise<unknown>;
}) {
  const [name, setName] = useState(schoolName);
  const [address, setAddress] = useState(neighborhood);
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    tapHaptic();
    setSaving(true);
    try {
      await onSave({ school_name: name, neighborhood: address });
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      id="school-profile"
      onSubmit={onSubmit}
      className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm"
    >
      <div className="flex items-center gap-2">
        <Building2 className="h-5 w-5 text-[#3B0764]" />
        <h2 className="text-lg font-bold">School Profile</h2>
      </div>
      <p className="text-sm text-muted">
        This name appears on student QR badges, WhatsApp alerts, and the parent portal.
      </p>
      <label className="block space-y-1">
        <span className="text-sm font-semibold">School Name</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="field"
          placeholder="Fortland International Academy, Abuja"
        />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-semibold">Neighborhood / Address</span>
        <input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          className="field"
          placeholder="Durumi, Abuja"
        />
      </label>
      <button
        type="submit"
        disabled={saving}
        className="tap w-full rounded-2xl bg-[#3B0764] font-semibold text-white disabled:opacity-60"
      >
        {saving ? "Saving…" : "Save School Profile"}
      </button>
    </form>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/10 px-3 py-3">
      <p className="text-xl font-extrabold">{value}</p>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-white/75">{label}</p>
    </div>
  );
}
