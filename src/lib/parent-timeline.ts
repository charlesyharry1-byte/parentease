import { SCAN_ACTION_LABELS } from "@/lib/constants";
import { custodyChainTitle } from "@/lib/custody";
import { listParentStudentLogs } from "@/lib/store";
import type { CareLog, ScanLog, Student } from "@/lib/types";

export type TimelineItem = {
  id: string;
  at: string;
  title: string;
  detail: string;
  tone: "teal" | "coral" | "amber";
  source: "scan" | "care";
  log_id: string;
  parent_acknowledged: boolean;
  acknowledged_at: string | null;
};

export function careTimelineTitle(log: CareLog): string {
  if (log.urgent) return "🚨 Sick-Bay Alert";
  if (log.category === "digest") return "🌙 Daily Care Digest";
  if (log.category === "feeding") return "🍼 Feeding";
  if (log.action.toLowerCase().includes("nap") || log.action.includes("😴") || log.action.includes("☀️")) {
    return "😴 Sleep";
  }
  if (
    log.action.toLowerCase().includes("diaper") ||
    log.action.toLowerCase().includes("potty") ||
    log.action.includes("🧷") ||
    log.action.includes("💩") ||
    log.action.includes("🚽")
  ) {
    return "🧷 Hygiene";
  }
  if (log.category === "health") return "🌡️ Health";
  if (log.category === "mood_learning") return "😊 Mood";
  if (log.category === "academics") return "📚 Academics";
  if (log.category === "attendance") return "✅ Attendance";
  if (log.category === "conduct") return "😊 Conduct";
  if (log.category === "welfare") return "🍱 Welfare";
  if (log.category === "exeat") return "🚪 Mid-Day Exeat";
  return "Care Update";
}

export async function buildParentTimeline(
  student: Student,
  options?: { history?: boolean },
): Promise<{ timeline: TimelineItem[]; scanLogs: ScanLog[]; careLogs: CareLog[] }> {
  const { scanLogs: scans, careLogs: cares } = await listParentStudentLogs(
    student.id,
    options,
  );
  const scanItems = scans.map((log: ScanLog) => ({
    id: `scan-${log.id}`,
    at: log.created_at,
    title: custodyChainTitle(log, student),
    detail: SCAN_ACTION_LABELS[log.action],
    tone: "teal" as const,
    source: "scan" as const,
    log_id: log.id,
    parent_acknowledged: Boolean(log.parent_acknowledged),
    acknowledged_at: log.acknowledged_at ?? null,
  }));
  const careItems = cares.map((log: CareLog) => ({
    id: `care-${log.id}`,
    at: log.created_at,
    title: careTimelineTitle(log),
    detail: log.action,
    tone: log.urgent ? ("coral" as const) : ("amber" as const),
    source: "care" as const,
    log_id: log.id,
    parent_acknowledged: Boolean(log.parent_acknowledged),
    acknowledged_at: log.acknowledged_at ?? null,
  }));
  return {
    timeline: [...scanItems, ...careItems].sort((a, b) => a.at.localeCompare(b.at)),
    scanLogs: scans,
    careLogs: cares,
  };
}
