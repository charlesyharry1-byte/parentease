"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { ScanLine } from "lucide-react";
import { CUSTODY, staffCustodyHolder } from "@/lib/constants";
import { entranceReceivePlan } from "@/lib/custody";
import { useAuth } from "@/lib/auth-context";
import { useData } from "@/lib/data-context";
import { playReceiveChime, tapHaptic } from "@/lib/session";
import { findStudentByQr } from "@/lib/store";
import type { Student } from "@/lib/types";

const QrScanner = dynamic(
  () => import("@/components/QrScanner").then((mod) => mod.QrScanner),
  { ssr: false },
);

export function EntranceReceiveScanner({
  scannerId,
  students,
}: {
  scannerId: string;
  students: Student[];
}) {
  const { session } = useAuth();
  const { recordCustody, notify } = useData();
  const [banner, setBanner] = useState<string | null>(null);
  const busyIds = useRef(new Set<string>());
  const bannerTimer = useRef<number | null>(null);

  const holder = staffCustodyHolder(
    session?.name || "School Staff",
    session?.role === "teacher" ? "teacher" : session?.role === "admin" ? "admin" : "gate",
  );

  function showBanner(message: string) {
    setBanner(message);
    if (bannerTimer.current != null) window.clearTimeout(bannerTimer.current);
    bannerTimer.current = window.setTimeout(() => setBanner(null), 2000);
  }

  async function receiveStudent(student: Student) {
    if (busyIds.current.has(student.id)) return;
    const plan = entranceReceivePlan(student);
    if (!plan) {
      notify(`${student.full_name} is already received at school.`, "info", 2000);
      return;
    }
    busyIds.current.add(student.id);
    tapHaptic();
    try {
      await recordCustody(
        {
          student_id: student.id,
          action: plan.action,
          status: CUSTODY.entrance,
          holder,
        },
        { silent: true },
      );
      playReceiveChime();
      showBanner(`✅ ${student.full_name} Received by ${session?.name || "School Staff"}`);
    } catch {
      // Toast is shown by the data layer.
    } finally {
      busyIds.current.delete(student.id);
    }
  }

  function onScan(code: string) {
    const match = findStudentByQr(students, code);
    if (!match) {
      notify("That QR badge is not on the live student register.", "error", 2000);
      return;
    }
    void receiveStudent(match);
  }

  return (
    <section className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
            Morning rush
          </p>
          <h2 className="mt-1 flex items-center gap-2 text-lg font-extrabold">
            <ScanLine className="h-5 w-5 text-[#0D9488]" />
            Receive Students at School Entrance
          </h2>
          <p className="mt-1 text-sm text-muted">
            Scan each QR badge as the child arrives. Custody moves off the bus
            immediately and the camera stays live for the next student.
          </p>
        </div>
      </div>
      {banner ? (
        <p className="rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-extrabold text-white">
          {banner}
        </p>
      ) : null}
      <QrScanner
        scannerId={scannerId}
        onScan={onScan}
        hint="Scan the next student badge — no need to pause"
      />
      <label className="block space-y-1">
        <span className="text-sm font-semibold">Camera fallback lookup</span>
        <select
          defaultValue=""
          onChange={(event) => {
            const student = students.find((item) => item.id === event.target.value);
            event.target.value = "";
            if (student) void receiveStudent(student);
          }}
          className="field"
        >
          <option value="">Receive a student without the camera…</option>
          {students.map((item) => (
            <option key={item.id} value={item.id}>
              {item.full_name} · {item.section} · {item.custody_status}
            </option>
          ))}
        </select>
      </label>
    </section>
  );
}
