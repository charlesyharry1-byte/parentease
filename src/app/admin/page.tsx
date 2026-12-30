"use client";

import { useEffect, useMemo } from "react";
import { DeliveryStatusPills } from "@/components/DeliveryStatusPills";
import { LoadingState } from "@/components/LoadingState";
import { classBand } from "@/lib/class-level";
import { SCAN_ACTION_LABELS } from "@/lib/constants";
import { useData } from "@/lib/data-context";
import { receiptFromCare, receiptFromScan } from "@/lib/delivery-status";
import { formatTime } from "@/lib/format";
import { schoolDayStats } from "@/lib/stats";

export default function AdminOverviewPage() {
  const { ready, students, scanLogs, careLogs, schoolProfile, refresh } = useData();

  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
  }, [ready, refresh]);

  const stats = useMemo(
    () => schoolDayStats(students, scanLogs, careLogs),
    [students, scanLogs, careLogs],
  );
  const crecheLogsToday = useMemo(() => {
    const crecheIds = new Set(
      students
        .filter((student) => classBand(student.section) === "creche")
        .map((student) => student.id),
    );
    return careLogs.filter(
      (log) => crecheIds.has(log.student_id) && log.category !== "digest",
    ).length;
  }, [students, careLogs]);
  const activity = useMemo(() => {
    const scans = scanLogs.map((log) => ({
      id: `scan-${log.id}`,
      at: log.created_at,
      title:
        students.find((student) => student.id === log.student_id)?.full_name ||
        "Student",
      detail: `${SCAN_ACTION_LABELS[log.action]}${
        log.picked_up_by ? ` · ${log.picked_up_by}` : ""
      }`,
      receipt: receiptFromScan(log),
    }));
    const cares = careLogs.map((log) => ({
      id: `care-${log.id}`,
      at: log.created_at,
      title:
        students.find((student) => student.id === log.student_id)?.full_name ||
        log.student_name ||
        "Student",
      detail: log.action,
      receipt: receiptFromCare(log),
    }));
    return [...scans, ...cares]
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 16);
  }, [scanLogs, careLogs, students]);

  if (!ready) return <LoadingState label="Loading the live admin dashboard…" />;

  return (
    <div className="space-y-4 lg:space-y-6">
      <section className="rounded-[1.5rem] bg-gradient-to-br from-[#3B0764] to-[#4C1D95] p-4 text-white shadow-md lg:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">
          Overview & Live Custody
        </p>
        <h1 className="mt-1 text-2xl font-extrabold lg:text-3xl">{schoolProfile.school_name}</h1>
        <p className="mt-1 text-sm text-white/80">
          {schoolProfile.neighborhood || "Whole-school live desk"}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <Stat label="Students Checked In" value={String(stats.checkedIn)} />
          <Stat label="On School Bus" value={String(stats.inTransit)} />
          <Stat label="Crèche Logs Today" value={String(crecheLogsToday)} />
          <Stat label="Subscription Paid" value={`${stats.feeRecovery}%`} />
        </div>
      </section>

      <section className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm">
        <h2 className="text-lg font-bold">Live School Activity Feed</h2>
        {activity.length === 0 ? (
          <p className="rounded-2xl bg-[#F8F5FF] px-3 py-3 text-sm text-muted">
            No bus, gate, pickup, or care updates yet today.
          </p>
        ) : (
          <ol className="space-y-2">
            {activity.map((item) => (
              <li key={item.id} className="rounded-2xl bg-[#F8F5FF] px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold">{item.title}</p>
                  <span className="text-xs text-muted">{formatTime(item.at)}</span>
                </div>
                <p className="mt-1 text-sm text-muted">{item.detail}</p>
                <DeliveryStatusPills receipt={item.receipt} />
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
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
