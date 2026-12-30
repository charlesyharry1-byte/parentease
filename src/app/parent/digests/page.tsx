"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpen } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { LoadingState } from "@/components/LoadingState";
import { ParentAcknowledgeButton } from "@/components/parent/ParentAcknowledgeButton";
import { ParentAlertPreferences } from "@/components/parent/ParentAlertPreferences";
import { classBand } from "@/lib/class-level";
import { useData } from "@/lib/data-context";
import { formatDateTime, isToday } from "@/lib/format";
import { useParentPortal } from "@/lib/parent-portal-context";
import { careTimelineTitle } from "@/lib/parent-timeline";
import { listParentStudentLogs } from "@/lib/store";
import type { CareLog } from "@/lib/types";

function dayKey(iso: string) {
  return new Date(iso).toDateString();
}

export default function ParentDigestsPage() {
  const { ready, notify, refresh } = useData();
  const { selected, ready: portalReady } = useParentPortal();
  const [digestState, setDigestState] = useState<{
    studentId: string;
    logs: CareLog[];
  } | null>(null);

  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
  }, [ready, refresh]);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    void listParentStudentLogs(selected.id, { history: true })
      .then((result) => {
        if (!cancelled) {
          setDigestState({ studentId: selected.id, logs: result.careLogs });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setDigestState({ studentId: selected.id, logs: [] });
          notify(
            err instanceof Error ? err.message : "Could not load care digests.",
            "error",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selected, notify]);

  const loaded = !selected || digestState?.studentId === selected.id;

  const groups = useMemo(() => {
    const logs =
      selected && digestState?.studentId === selected.id ? digestState.logs : [];
    const map = new Map<string, CareLog[]>();
    for (const log of [...logs].sort((a, b) => b.created_at.localeCompare(a.created_at))) {
      const key = dayKey(log.created_at);
      const list = map.get(key) ?? [];
      list.push(log);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [digestState, selected]);

  if (!ready || !portalReady || !loaded) {
    return <LoadingState label="Opening care and academic digests…" />;
  }

  if (!selected) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No linked children"
        copy="This WhatsApp number is not on the student register."
      />
    );
  }

  const band = classBand(selected.section);
  const heading =
    band === "creche"
      ? "Crèche feeding, nap, and diaper summaries"
      : "Homework, attendance, and class digests";

  return (
    <div className="space-y-4">
      <section className="rounded-[1.5rem] bg-white p-4 shadow-sm">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
          Daily Care & Academic Digests
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">{selected.full_name}</h1>
        <p className="mt-1 text-sm text-muted">{heading}</p>
      </section>

      {groups.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No digests yet"
          copy="Care notes and class updates will collect here after teachers log them."
        />
      ) : (
        groups.map(([day, dayLogs]) => (
          <section key={day} className="space-y-2 rounded-[1.5rem] bg-white p-4 shadow-sm">
            <h2 className="font-bold">
              {dayLogs[0] && isToday(dayLogs[0].created_at) ? "Today" : day}
            </h2>
            {dayLogs.map((log) => (
              <article
                key={log.id}
                className={`rounded-2xl px-3 py-3 ${
                  log.urgent ? "bg-rose-50" : "bg-[#F8F5FF]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold">{careTimelineTitle(log)}</p>
                  <span className="text-xs text-muted">{formatDateTime(log.created_at)}</span>
                </div>
                <p className="mt-1 text-sm">{log.action}</p>
                {log.note ? <p className="mt-1 text-sm text-muted">{log.note}</p> : null}
                <ParentAcknowledgeButton
                  source="care"
                  logId={log.id}
                  acknowledged={Boolean(log.parent_acknowledged)}
                  acknowledgedAt={log.acknowledged_at ?? null}
                  onAcknowledged={() => {
                    void listParentStudentLogs(selected.id, { history: true }).then(
                      (result) => {
                        setDigestState({ studentId: selected.id, logs: result.careLogs });
                      },
                    );
                  }}
                />
              </article>
            ))}
          </section>
        ))
      )}

      <ParentAlertPreferences />
    </div>
  );
}
