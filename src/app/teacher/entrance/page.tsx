"use client";

import { useEffect, useMemo, useState } from "react";
import { GraduationCap } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { EntranceReceiveScanner } from "@/components/EntranceReceiveScanner";
import { LoadingState } from "@/components/LoadingState";
import { CUSTODY } from "@/lib/constants";
import { isInClass, isPickedUp } from "@/lib/custody";
import { useAuth } from "@/lib/auth-context";
import { useData } from "@/lib/data-context";
import { tapHaptic } from "@/lib/session";
import { isWaitingAtEntrance } from "@/lib/teacher-desk";
import type { Student } from "@/lib/types";

export default function TeacherEntrancePage() {
  const { session } = useAuth();
  const { ready, students, recordCustody, notify, refresh } = useData();
  const [busy, setBusy] = useState(false);

  const entranceStudents = useMemo(
    () => students.filter((student) => isWaitingAtEntrance(student)),
    [students],
  );

  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
    const timer = window.setInterval(() => {
      void refresh({ silent: true });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [ready, refresh]);

  async function receiveInClass(student: Student, options?: { quiet?: boolean }) {
    if (isInClass(student.custody_status) || isPickedUp(student.custody_status)) {
      return;
    }
    if (!isWaitingAtEntrance(student)) {
      notify(
        `${student.full_name} must be received at the school entrance before class handover.`,
        "error",
      );
      throw new Error("Entrance receive required");
    }
    await recordCustody(
      {
        student_id: student.id,
        action: "class_received",
        status: CUSTODY.inClass,
        holder: session?.name || "Class Teacher",
      },
      { silent: true },
    );
    if (!options?.quiet) {
      notify(`${student.full_name} is now in class.`, "success", 2000);
    }
  }

  async function acceptAllIntoClass() {
    if (entranceStudents.length === 0) return;
    tapHaptic();
    setBusy(true);
    try {
      for (const student of entranceStudents) {
        await receiveInClass(student, { quiet: true });
      }
      notify(
        `${entranceStudents.length} student${entranceStudents.length === 1 ? "" : "s"} accepted into class.`,
        "success",
      );
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <LoadingState label="Opening morning entrance desk…" />;

  return (
    <div className="space-y-4">
      <section className="rounded-[1.5rem] bg-gradient-to-br from-[#0D9488] to-[#3B0764] p-4 text-white shadow-md">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">
          Morning Entrance
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">QR scanner & handover</h1>
        <p className="mt-1 text-sm text-white/80">
          Receive students off the bus or gate, then accept the waiting queue into class.
        </p>
      </section>

      <EntranceReceiveScanner scannerId="teacher-entrance-qr" students={students} />

      {entranceStudents.length > 0 ? (
        <section className="space-y-3 rounded-[1.5rem] bg-amber-50 p-4 shadow-sm">
          <p className="text-base font-extrabold text-amber-950">
            {entranceStudents.length} Student{entranceStudents.length === 1 ? "" : "s"} Arrived
            at Entrance — Ready for Class Handover
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void acceptAllIntoClass()}
            className="tap w-full rounded-2xl bg-[#0D9488] text-sm font-bold text-white disabled:opacity-60"
          >
            Accept All into Class
          </button>
          <ul className="space-y-2">
            {entranceStudents.map((student) => (
              <li
                key={student.id}
                className="flex items-center justify-between gap-3 rounded-2xl bg-white px-3 py-3 shadow-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-bold">{student.full_name}</p>
                  <p className="text-xs text-muted">
                    {student.section} · {student.custody_status}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    tapHaptic();
                    void receiveInClass(student);
                  }}
                  className="tap shrink-0 rounded-2xl bg-[#3B0764] px-4 text-sm font-bold text-white disabled:opacity-60"
                >
                  In Class
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <EmptyState
          icon={GraduationCap}
          title="No students waiting at the entrance"
          copy="Scan the next badge as children arrive. Accepted students appear on the class roster."
        />
      )}
    </div>
  );
}
