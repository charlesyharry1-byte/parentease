"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Plus, Printer, QrCode, Trash2, Users } from "lucide-react";
import { BatchBadgePrintModal } from "@/components/BatchBadgePrintModal";
import { EmptyState } from "@/components/EmptyState";
import { LoadingState } from "@/components/LoadingState";
import { StudentBadgeModal } from "@/components/StudentBadgeModal";
import { isSelfDismissEligible } from "@/lib/class-level";
import { custodyTone } from "@/lib/custody";
import { useData } from "@/lib/data-context";
import { formatNaira, formatTime } from "@/lib/format";
import { tapHaptic } from "@/lib/session";
import { SECTIONS, type PickupPerson, type Section, type Student } from "@/lib/types";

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
  const [busRoute, setBusRoute] = useState("Bus A");
  const [parentName, setParentName] = useState("");
  const [parentWhatsapp, setParentWhatsapp] = useState("+234");
  const [termFee, setTermFee] = useState("185000");
  const [feeBalance, setFeeBalance] = useState("185000");
  const [pickups, setPickups] = useState<PickupPerson[]>([emptyPickup()]);
  const [dismissId, setDismissId] = useState<string | null>(null);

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

  if (!ready) return <LoadingState label="Loading the student roster…" />;

  return (
    <div className="space-y-4">
      <section className="rounded-[1.5rem] bg-white p-4 shadow-sm">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
          Student Roster & QR Badges
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">Students</h1>
        <p className="mt-1 text-sm text-muted">
          Search the register, add one child, and print QR ID badges.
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

      <form onSubmit={onSubmit} className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm">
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

      {badgeStudent ? (
        <StudentBadgeModal student={badgeStudent} onClose={() => setBadgeStudent(null)} />
      ) : null}
      {batchPrintOpen ? (
        <BatchBadgePrintModal
          students={rosterStudents}
          onClose={() => setBatchPrintOpen(false)}
        />
      ) : null}
    </div>
  );
}
