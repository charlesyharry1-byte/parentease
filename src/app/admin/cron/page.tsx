"use client";

import { useEffect, useState } from "react";
import { Clock3, Play } from "lucide-react";
import { LoadingState } from "@/components/LoadingState";
import { apiRequest } from "@/lib/api-client";
import { tapHaptic } from "@/lib/session";

type CronJobCard = {
  id: string;
  path: string;
  schedule: string;
  localTime: string;
  title: string;
  copy: string;
};

type CronPanel = {
  jobs: CronJobCard[];
  cronSecretConfigured: boolean;
};

type CronRunResult = {
  job: string;
  ranAt: string;
  schools: number;
  results: Array<Record<string, unknown>>;
};

export default function AdminCronPage() {
  const [panel, setPanel] = useState<CronPanel | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyJob, setBusyJob] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<CronRunResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    void apiRequest<CronPanel>("/api/admin/cron")
      .then((data) => {
        if (!cancelled) setPanel(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load cron jobs.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function runJob(job: string) {
    tapHaptic();
    setBusyJob(job);
    setError(null);
    try {
      const result = await apiRequest<CronRunResult>("/api/admin/cron", {
        method: "POST",
        body: JSON.stringify({ job }),
      });
      setLastResult(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not run that job.");
    } finally {
      setBusyJob(null);
    }
  }

  if (!panel && !error) return <LoadingState label="Loading scheduled school jobs…" />;

  return (
    <div className="space-y-4">
      <section className="rounded-[1.5rem] bg-white p-4 shadow-sm">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
          Automated school jobs
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">Cron test panel</h1>
        <p className="mt-1 text-sm text-muted">
          Vercel runs these jobs on the UTC clock. Use the buttons below to test the
          same work for this school without waiting for the next schedule.
        </p>
        {panel ? (
          <p className="mt-3 rounded-2xl bg-[#F8F5FF] px-3 py-3 text-sm text-[#3B0764]">
            {panel.cronSecretConfigured
              ? "CRON_SECRET is set, so production Vercel Cron requests can authorize."
              : "Set CRON_SECRET on Vercel before the live schedules can run."}
          </p>
        ) : null}
      </section>

      {error ? (
        <p className="rounded-2xl bg-rose-50 px-3 py-3 text-sm text-rose-800">{error}</p>
      ) : null}

      <div className="grid gap-3">
        {(panel?.jobs ?? []).map((job) => (
          <article key={job.id} className="rounded-[1.5rem] bg-white p-4 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="rounded-2xl bg-[#F5F3FF] p-2 text-[#3B0764]">
                <Clock3 className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-extrabold">{job.title}</h2>
                <p className="mt-1 text-sm text-muted">{job.copy}</p>
                <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-[#3B0764]">
                  {job.localTime}
                </p>
                <p className="mt-1 font-mono text-xs text-muted">
                  {job.schedule} · {job.path}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={busyJob !== null}
              onClick={() => void runJob(job.id)}
              className="tap mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#3B0764] text-sm font-semibold text-white disabled:opacity-60"
            >
              <Play className="h-4 w-4" />
              {busyJob === job.id ? "Running…" : "Run now"}
            </button>
          </article>
        ))}
      </div>

      {lastResult ? (
        <section className="rounded-[1.5rem] bg-white p-4 shadow-sm">
          <h2 className="text-lg font-bold">Last test result</h2>
          <p className="mt-1 text-sm text-muted">
            {lastResult.job} · {new Date(lastResult.ranAt).toLocaleString("en-NG")} ·{" "}
            {lastResult.schools} school{lastResult.schools === 1 ? "" : "s"}
          </p>
          <pre className="mt-3 overflow-x-auto rounded-2xl bg-[#F8F5FF] p-3 text-xs text-ink">
            {JSON.stringify(lastResult.results, null, 2)}
          </pre>
        </section>
      ) : null}
    </div>
  );
}
