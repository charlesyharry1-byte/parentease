"use client";

import { FormEvent, useEffect, useState } from "react";
import { Building2, Shield, Trash2 } from "lucide-react";
import { SafetySchedulersCard } from "@/components/admin/SafetySchedulersCard";
import { LoadingState } from "@/components/LoadingState";
import { STAFF_ROLES } from "@/lib/constants";
import { useData } from "@/lib/data-context";
import { tapHaptic } from "@/lib/session";
import type { LogRetentionDays } from "@/lib/school-profile";
import type { StaffRole } from "@/lib/types";

export default function AdminStaffPage() {
  const {
    ready,
    staff,
    schoolProfile,
    createStaff,
    removeStaff,
    updateSchoolProfile,
    refresh,
  } = useData();
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPhone, setStaffPhone] = useState("");
  const [staffPin, setStaffPin] = useState("");
  const [staffRole, setStaffRole] = useState<StaffRole>("gate");
  const [staffRoute, setStaffRoute] = useState("Bus A");

  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
  }, [ready, refresh]);

  async function onStaffSubmit(event: FormEvent) {
    event.preventDefault();
    tapHaptic();
    setFormError(null);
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

  if (!ready) return <LoadingState label="Loading staff accounts…" />;

  return (
    <div className="space-y-4">
      <section className="rounded-[1.5rem] bg-white p-4 shadow-sm">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
          Staff Accounts & School Settings
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">Staff & school</h1>
        <p className="mt-1 text-sm text-muted">
          Manage gate, driver, and teacher PIN logins, then keep the school profile
          current.
        </p>
      </section>

      <SchoolProfileForm
        key={`${schoolProfile.school_name}|${schoolProfile.neighborhood}`}
        schoolName={schoolProfile.school_name}
        neighborhood={schoolProfile.neighborhood}
        onSave={updateSchoolProfile}
      />

      <RetentionPolicyForm
        key={schoolProfile.log_retention_days}
        retentionDays={schoolProfile.log_retention_days}
        onSave={updateSchoolProfile}
      />

      <form onSubmit={onStaffSubmit} className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm">
        <h2 className="text-lg font-bold">Staff PIN Accounts</h2>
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
        {formError ? <p className="text-sm text-rose-600">{formError}</p> : null}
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

      <SafetySchedulersCard />
    </div>
  );
}

function RetentionPolicyForm({
  retentionDays,
  onSave,
}: {
  retentionDays: LogRetentionDays;
  onSave: (input: { log_retention_days: LogRetentionDays }) => Promise<unknown>;
}) {
  const [days, setDays] = useState<LogRetentionDays>(retentionDays);
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    tapHaptic();
    setSaving(true);
    try {
      await onSave({ log_retention_days: days });
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm"
    >
      <div className="flex items-center gap-2">
        <Shield className="h-5 w-5 text-[#3B0764]" />
        <h2 className="text-lg font-bold">Data Privacy & Log Retention Policy</h2>
      </div>
      <p className="text-sm text-muted">
        Daily scan logs, crèche care logs, and bus GPS history are deleted automatically
        after this window. Student profiles stay on the register.
      </p>
      <label className="block space-y-1">
        <span className="text-sm font-semibold">Keep sensitive child logs for</span>
        <select
          value={days}
          onChange={(event) => setDays(Number(event.target.value) === 30 ? 30 : 14)}
          className="field"
        >
          <option value={14}>14 Days (default)</option>
          <option value={30}>30 Days</option>
        </select>
      </label>
      <button
        type="submit"
        disabled={saving}
        className="tap w-full rounded-2xl bg-[#3B0764] font-semibold text-white disabled:opacity-60"
      >
        {saving ? "Saving…" : "Save retention policy"}
      </button>
    </form>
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
