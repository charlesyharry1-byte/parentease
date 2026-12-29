"use client";

import { useEffect, useMemo, useState } from "react";
import { ClipboardList, Search } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { LoadingState } from "@/components/LoadingState";
import { SCAN_ACTION_LABELS } from "@/lib/constants";
import { custodyChainTitle } from "@/lib/custody";
import { useData } from "@/lib/data-context";
import { formatDateTime, isToday } from "@/lib/format";
import type { ScanAction } from "@/lib/types";

const GATE_LOG_ACTIONS: ScanAction[] = [
  "morning_checkin",
  "walkin_checkin",
  "entrance_handover",
  "bus_gate_handover",
  "afternoon_pickup",
];

export default function SecurityLogsPage() {
  const { ready, students, scanLogs, refresh } = useData();
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
    const timer = window.setInterval(() => {
      void refresh({ silent: true });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [ready, refresh]);

  const studentsById = useMemo(
    () => new Map(students.map((student) => [student.id, student])),
    [students],
  );

  const todayLogs = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return scanLogs
      .filter(
        (log) =>
          GATE_LOG_ACTIONS.includes(log.action) && isToday(log.created_at),
      )
      .slice()
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .filter((log) => {
        if (!needle) return true;
        const student = studentsById.get(log.student_id);
        const haystack = [
          log.student_name,
          student?.full_name,
          student?.section,
          log.picked_up_by,
          SCAN_ACTION_LABELS[log.action],
          custodyChainTitle(log, student),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return haystack.includes(needle);
      });
  }, [query, scanLogs, studentsById]);

  if (!ready) return <LoadingState label="Loading today’s gate log…" />;

  return (
    <div className="space-y-4">
      <section className="rounded-[1.5rem] bg-gradient-to-br from-[#3B0764] to-[#0D9488] p-4 text-white shadow-md lg:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">
          Gate & Custody Audit
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">Today’s log</h1>
        <p className="mt-1 text-sm text-white/80">
          Every check-in, bus handover, and pickup release recorded at the gate today.
        </p>
      </section>

      <label className="flex items-center gap-2 rounded-[1.4rem] bg-white px-4 shadow-sm">
        <Search className="h-5 w-5 text-[#3B0764]" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search student, action, or pickup person"
          className="field border-0 px-0 shadow-none focus:shadow-none"
        />
      </label>

      {todayLogs.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={query.trim() ? "No matching gate events" : "No gate events yet today"}
          copy="Morning scans, bus handovers, and afternoon releases will appear here with timestamps."
        />
      ) : (
        <ul className="space-y-3">
          {todayLogs.map((log) => {
            const student = studentsById.get(log.student_id);
            const name = log.student_name || student?.full_name || "Student";
            return (
              <li key={log.id} className="rounded-[1.4rem] bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-lg font-extrabold">{name}</p>
                    <p className="text-sm text-muted">
                      {student?.section || "Class"} · {SCAN_ACTION_LABELS[log.action]}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#F5F3FF] px-2.5 py-1 text-[11px] font-semibold text-[#3B0764]">
                    {formatDateTime(log.created_at)}
                  </span>
                </div>
                <p className="mt-3 text-sm font-semibold text-ink">
                  {custodyChainTitle(log, student)}
                </p>
                <p className="mt-1 text-sm text-muted">
                  Verified person: {log.picked_up_by || "School staff"}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
