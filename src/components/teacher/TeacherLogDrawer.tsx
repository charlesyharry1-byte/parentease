"use client";

import { useMemo, useState } from "react";
import { DoorOpen, HeartPulse, X } from "lucide-react";
import { type CarePreset } from "@/lib/constants";
import { formatTime } from "@/lib/format";
import { tapHaptic } from "@/lib/session";
import {
  logChipGroupsFor,
  notePlaceholderFor,
  todayClassLogs,
} from "@/lib/teacher-desk";
import type { CareLog, ClassBand, Student } from "@/lib/types";

export type TeacherLogDraft = {
  chips: CarePreset[];
  note: string;
  temperature: string;
  urgent: boolean;
};

export function TeacherLogDrawer({
  open,
  band,
  students,
  careLogs,
  busy,
  allowExeat,
  onClose,
  onSave,
  onExeat,
}: {
  open: boolean;
  band: ClassBand;
  students: Student[];
  careLogs: CareLog[];
  busy: boolean;
  allowExeat?: boolean;
  onClose: () => void;
  onSave: (draft: TeacherLogDraft) => Promise<void>;
  onExeat?: () => Promise<void>;
}) {
  const [selectedActions, setSelectedActions] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [temperature, setTemperature] = useState("");
  const [urgent, setUrgent] = useState(false);

  const lead = students[0] ?? null;
  const batch = students.length > 1;
  const groups = useMemo(() => logChipGroupsFor(band) ?? [], [band]);
  const allPresets = useMemo(
    () =>
      groups.flatMap((group) =>
        Array.isArray(group?.presets)
          ? group.presets.filter((preset) => Boolean(preset?.action))
          : [],
      ),
    [groups],
  );
  const selectedChips = allPresets.filter(
    (preset) => preset?.action && selectedActions.includes(preset.action),
  );
  const tempSelected = selectedChips.some((chip) => chip.label === "Temp Check");
  const todayLogs = lead && !batch ? todayClassLogs(careLogs, lead.id) : [];

  if (!open || !lead) return null;

  const title = batch
    ? `Logging Today's Update for ${students.length} Students`
    : `Logging Today's Update for ${lead.full_name} (${lead.section})`;

  function toggleChip(action: string) {
    tapHaptic();
    setSelectedActions((prev) =>
      prev.includes(action)
        ? prev.filter((item) => item !== action)
        : [...prev, action],
    );
  }

  async function save() {
    if (selectedChips.length === 0 && !note.trim()) {
      return;
    }
    await onSave({
      chips: selectedChips,
      note: note.trim(),
      temperature,
      urgent,
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#3B0764]/60 p-3">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-[1.5rem] bg-white p-4 shadow-md lg:max-w-2xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#F97316]">
              {batch ? "Batch update" : "One student"}
            </p>
            <h2 className="mt-1 text-xl font-extrabold leading-7">{title}</h2>
            {batch ? (
              <p className="mt-1 text-sm text-muted">
                {students.map((student) => student.full_name).join(" · ")}
              </p>
            ) : (
              <p className="mt-1 text-sm text-muted">
                {lead.section} · {lead.custody_status}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="tap rounded-full p-2 text-[#3B0764]"
            aria-label="Close log drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <section className="space-y-3">
          <p className="text-sm font-extrabold text-[#3B0764]">
            1. Tap what happened
          </p>
          {groups.map((group) => (
            <div key={group.title} className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-muted">
                {group.title}
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {group.presets.map((preset) => {
                  const selected = selectedActions.includes(preset.action);
                  return (
                    <button
                      key={preset.action}
                      type="button"
                      disabled={busy}
                      onClick={() => toggleChip(preset.action)}
                      className={`tap flex min-h-[72px] flex-col items-center justify-center rounded-2xl px-2 text-center shadow-sm disabled:opacity-60 ${
                        selected
                          ? "bg-[#3B0764] text-white ring-2 ring-[#F97316]"
                          : "bg-[#FFF7ED] text-[#3B0764] ring-1 ring-[#F97316]/20"
                      }`}
                    >
                      <span className="text-2xl leading-none">{preset.emoji}</span>
                      <span className="mt-1 text-xs font-bold">{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </section>

        {tempSelected ? (
          <section className="mt-4 space-y-2 rounded-2xl border border-rose-200 bg-rose-50 p-3">
            <h3 className="flex items-center gap-2 font-bold text-rose-700">
              <HeartPulse className="h-4 w-4" />
              Temperature check
            </h3>
            <input
              value={temperature}
              onChange={(event) => setTemperature(event.target.value)}
              inputMode="decimal"
              placeholder="Temperature (°C)"
              className="field"
            />
            {!batch ? (
              <label className="flex min-h-[56px] items-center gap-2 rounded-2xl bg-white px-3 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={urgent}
                  onChange={(event) => setUrgent(event.target.checked)}
                />
                Urgent Sick-Bay WhatsApp Alert
              </label>
            ) : null}
          </section>
        ) : null}

        <label className="mt-4 block space-y-1">
          <span className="text-sm font-extrabold text-[#3B0764]">
            2. Optional short note
          </span>
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="field min-h-[88px] py-3"
            placeholder={notePlaceholderFor(band)}
          />
        </label>

        <section className="mt-4 space-y-2 rounded-2xl bg-[#F8F5FF] p-3">
          <p className="text-sm font-extrabold text-[#3B0764]">
            3. Live preview
          </p>
          {batch ? (
            <p className="text-sm text-ink">
              This update will be saved for all {students.length} selected
              students.
            </p>
          ) : todayLogs.length === 0 ? (
            <p className="text-sm text-muted">No updates logged for this child yet today.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {todayLogs.map((log) => (
                <span
                  key={log.id}
                  className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-[#3B0764] shadow-sm"
                >
                  {formatTime(log.created_at)} · {log.action}
                </span>
              ))}
            </div>
          )}
          {selectedChips.length > 0 || note.trim() ? (
            <p className="text-sm font-semibold text-[#0D9488]">
              Saving now:{" "}
              {[
                ...selectedChips.map((chip) => chip.action),
                note.trim() ? `Note · ${note.trim()}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          ) : (
            <p className="text-sm text-muted">
              Choose a chip or type a note, then tap Save Update.
            </p>
          )}
        </section>

        <button
          type="button"
          disabled={busy || (selectedChips.length === 0 && !note.trim())}
          onClick={() => void save()}
          className="tap mt-4 w-full rounded-2xl bg-[#F97316] text-base font-extrabold text-white disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save Update"}
        </button>

        {allowExeat && !batch && onExeat ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void onExeat()}
            className="tap mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#3B0764] text-sm font-bold text-white disabled:opacity-60"
          >
            <DoorOpen className="h-4 w-4" />
            Issue Mid-Day Exeat Pass
          </button>
        ) : null}
      </div>
    </div>
  );
}
