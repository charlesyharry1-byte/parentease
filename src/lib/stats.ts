import type { CareLog, ScanLog, Student } from "./types";

export function schoolDayStats(
  students: Student[],
  scanLogs: ScanLog[],
  careLogs: CareLog[],
) {
  const checkedInIds = new Set(
    scanLogs
      .filter((log) => log.action === "morning_checkin")
      .map((log) => log.student_id),
  );
  const pickedUpIds = new Set(
    scanLogs
      .filter((log) => log.action === "afternoon_pickup")
      .map((log) => log.student_id),
  );
  const pendingPickups = [...checkedInIds].filter(
    (id) => !pickedUpIds.has(id),
  ).length;
  const totalFees = students.reduce((sum, student) => sum + student.term_fee, 0);
  const outstanding = students.reduce(
    (sum, student) => sum + student.fee_balance,
    0,
  );
  const recovered = Math.max(totalFees - outstanding, 0);
  const feeRecovery =
    totalFees > 0 ? Math.round((recovered / totalFees) * 100) : 100;
  const urgentAlerts = careLogs.filter((log) => log.urgent).length;

  return {
    checkedIn: checkedInIds.size,
    pendingPickups,
    crecheLogs: careLogs.length,
    feeRecovery,
    outstandingCount: students.filter((student) => student.fee_balance > 0)
      .length,
    urgentAlerts,
    busBoardings: scanLogs.filter((log) => log.action === "bus_boarding").length,
  };
}
