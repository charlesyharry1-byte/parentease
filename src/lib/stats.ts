import { CUSTODY } from "./constants";
import { isPickedUp } from "./custody";
import type { CareLog, ScanLog, Student } from "./types";

export function schoolDayStats(
  students: Student[],
  scanLogs: ScanLog[],
  careLogs: CareLog[],
) {
  const atSchool = students.filter((student) => {
    const status = student.custody_status.toLowerCase();
    return (
      status.includes("school") ||
      status.includes("class") ||
      status.includes("crèche") ||
      status.includes("creche")
    );
  }).length;
  const inTransit = students.filter((student) =>
    student.custody_status.toLowerCase().includes("transit"),
  ).length;
  const pendingPickups = students.filter((student) => {
    const status = student.custody_status;
    return (
      !isPickedUp(status) &&
      status !== CUSTODY.home &&
      (status.toLowerCase().includes("school") ||
        status.toLowerCase().includes("class") ||
        status.toLowerCase().includes("transit"))
    );
  }).length;
  const totalFees = students.reduce((sum, student) => sum + student.term_fee, 0);
  const outstanding = students.reduce(
    (sum, student) => sum + student.fee_balance,
    0,
  );
  const recovered = Math.max(totalFees - outstanding, 0);
  const feeRecovery =
    totalFees > 0 ? Math.round((recovered / totalFees) * 100) : 100;
  const urgentAlerts = careLogs.filter((log) => log.urgent).length;
  const checkedInIds = new Set(
    scanLogs
      .filter((log) =>
        [
          "morning_checkin",
          "walkin_checkin",
          "bus_gate_handover",
          "entrance_handover",
          "class_received",
        ].includes(
          log.action,
        ),
      )
      .map((log) => log.student_id),
  );

  return {
    checkedIn: Math.max(atSchool, checkedInIds.size),
    pendingPickups,
    crecheLogs: careLogs.filter((log) => log.category !== "digest").length,
    feeRecovery,
    outstandingCount: students.filter((student) => student.fee_balance > 0)
      .length,
    urgentAlerts,
    busBoardings: scanLogs.filter((log) =>
      ["bus_boarding", "morning_bus_pickup", "afternoon_bus_boarding"].includes(
        log.action,
      ),
    ).length,
    inTransit,
    atHome: students.filter((student) => student.custody_status === CUSTODY.home)
      .length,
  };
}
