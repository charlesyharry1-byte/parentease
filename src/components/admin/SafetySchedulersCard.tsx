"use client";

import { useState } from "react";
import { Clock3, Loader2 } from "lucide-react";
import { tapHaptic } from "@/lib/session";

type SchedulerJob = {
  id: "bus-sweep" | "daily-digests" | "midnight-reset";
  path: string;
  title: string;
};

type CronSchoolResult = {
  flagged?: number;
  leftoverStudents?: string[];
  compiled?: number;
  skipped?: number;
  resetStudents?: number;
  unresolved?: unknown[];
  stoppedTrips?: number;
  purgedScanLogs?: number;
  purgedCareLogs?: number;
  purgedGpsLogs?: number;
  retentionDays?: number;
};

type CronRunResult = {
  job?: string;
  ranAt?: string;
  schools?: number;
  results?: CronSchoolResult[];
  error?: string;
};

type JobBanner = {
  tone: "green" | "amber";
  summary: string;
};

const JOBS: SchedulerJob[] = [
  {
    id: "bus-sweep",
    path: "/api/cron/bus-sweep",
    title: "8:30 AM WAT — Morning Bus Safety Sweep",
  },
  {
    id: "daily-digests",
    path: "/api/cron/daily-digests",
    title: "3:00 PM WAT — Automated Daily Parent Digests",
  },
  {
    id: "midnight-reset",
    path: "/api/cron/midnight-reset",
    title: "11:59 PM WAT — Midnight Security & Custody Reset",
  },
];

function firstResult(payload: CronRunResult): CronSchoolResult {
  return payload.results?.[0] ?? {};
}

function summarizeJob(job: SchedulerJob, payload: CronRunResult): JobBanner {
  const result = firstResult(payload);

  if (job.id === "bus-sweep") {
    const flagged = Number(result.flagged ?? 0);
    const leftover = result.leftoverStudents?.length ?? 0;
    const stopped = Number(result.stoppedTrips ?? 0);
    return {
      tone: leftover > 0 ? "amber" : "green",
      summary:
        leftover > 0
          ? `${flagged} student${flagged === 1 ? "" : "s"} flagged. ${leftover} still marked on the morning bus. ${stopped} empty trip${stopped === 1 ? "" : "s"} stopped.`
          : `${flagged} student${flagged === 1 ? "" : "s"} flagged. ${stopped} empty trip${stopped === 1 ? "" : "s"} stopped.`,
    };
  }

  if (job.id === "daily-digests") {
    const compiled = Number(result.compiled ?? 0);
    const skipped = Number(result.skipped ?? 0);
    return {
      tone: "green",
      summary: `${compiled} digest${compiled === 1 ? "" : "s"} compiled. ${skipped} already on the parent timeline.`,
    };
  }

  const reset = Number(result.resetStudents ?? 0);
  const unresolved = result.unresolved?.length ?? 0;
  const stopped = Number(result.stoppedTrips ?? 0);
  const purged =
    Number(result.purgedScanLogs ?? 0) +
    Number(result.purgedCareLogs ?? 0) +
    Number(result.purgedGpsLogs ?? 0);
  const retention = Number(result.retentionDays ?? 14);
  return {
    tone: unresolved > 0 ? "amber" : "green",
    summary:
      unresolved > 0
        ? `${reset} student pass${reset === 1 ? "" : "es"} reset. ${unresolved} unresolved custody record${unresolved === 1 ? "" : "s"} cleared. ${stopped} bus trip${stopped === 1 ? "" : "s"} stopped. ${purged} log${purged === 1 ? "" : "s"} older than ${retention} days removed.`
        : `${reset} student pass${reset === 1 ? "" : "es"} reset. ${stopped} bus trip${stopped === 1 ? "" : "s"} stopped. ${purged} log${purged === 1 ? "" : "s"} older than ${retention} days removed.`,
  };
}

export function SafetySchedulersCard() {
  const [busyJob, setBusyJob] = useState<SchedulerJob["id"] | null>(null);
  const [banners, setBanners] = useState<Partial<Record<SchedulerJob["id"], JobBanner>>>(
    {},
  );

  async function runTest(job: SchedulerJob) {
    tapHaptic();
    setBusyJob(job.id);
    try {
      const response = await fetch(job.path, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });
      const payload = (await response.json().catch(() => null)) as CronRunResult | null;
      if (!response.ok || !payload) {
        setBanners((current) => ({
          ...current,
          [job.id]: {
            tone: "amber",
            summary:
              payload?.error ||
              `Could not run ${job.title}. Sign in again as school admin and retry.`,
          },
        }));
        return;
      }
      setBanners((current) => ({
        ...current,
        [job.id]: summarizeJob(job, payload),
      }));
    } catch {
      setBanners((current) => ({
        ...current,
        [job.id]: {
          tone: "amber",
          summary: "The live test could not reach the scheduler endpoint.",
        },
      }));
    } finally {
      setBusyJob(null);
    }
  }

  return (
    <section className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="rounded-2xl bg-[#F5F3FF] p-2 text-[#3B0764]">
          <Clock3 className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold">Automated Safety Schedulers</h2>
          <p className="mt-1 text-sm text-muted">
            Vercel runs these jobs on the WAT clock. Use Run Test Now to execute the
            same work for this school immediately.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {JOBS.map((job) => {
          const banner = banners[job.id];
          const running = busyJob === job.id;
          return (
            <article key={job.id} className="rounded-2xl bg-[#F8F5FF] px-3 py-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{job.title}</p>
                  <p className="mt-1 font-mono text-xs text-muted">{job.path}</p>
                </div>
                <button
                  type="button"
                  disabled={busyJob !== null}
                  onClick={() => void runTest(job)}
                  className="tap inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#3B0764] px-4 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {running ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {running ? "Running…" : "Run Test Now"}
                </button>
              </div>
              {banner ? (
                <p
                  className={`mt-3 rounded-2xl px-3 py-3 text-sm ${
                    banner.tone === "green"
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-amber-50 text-amber-900"
                  }`}
                >
                  {banner.summary}
                </p>
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}
