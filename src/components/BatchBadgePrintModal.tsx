"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import { Printer, X } from "lucide-react";
import { ParentEaseLogo } from "./ParentEaseLogo";
import { useData } from "@/lib/data-context";
import type { Student } from "@/lib/types";

type Props = {
  students: Student[];
  onClose: () => void;
};

export function BatchBadgePrintModal({ students, onClose }: Props) {
  const { schoolProfile } = useData();
  const classOptions = useMemo(() => {
    const values = Array.from(
      new Set(students.map((student) => student.section).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b));
    return values;
  }, [students]);
  const [section, setSection] = useState("all");
  const [mounted, setMounted] = useState(false);
  const visible = useMemo(
    () =>
      section === "all"
        ? students
        : students.filter((student) => student.section === section),
    [section, students],
  );

  useEffect(() => {
    setMounted(true);
    document.body.classList.add("printing-batch-badges");
    return () => document.body.classList.remove("printing-batch-badges");
  }, []);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-navy/60 p-3 sm:items-center">
      <div className="no-print max-h-[92dvh] w-full max-w-4xl overflow-auto rounded-2xl border border-slate-200/70 bg-white p-5 shadow-md">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-ink">Batch Print QR Badges</h2>
            <p className="text-sm text-muted">
              Print 8 ID cards per A4 page, then laminate at a business centre.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 transition hover:bg-slate-100"
            aria-label="Close batch print"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <label className="mb-3 block space-y-1">
          <span className="text-sm font-semibold">Class / Section</span>
          <select
            value={section}
            onChange={(event) => setSection(event.target.value)}
            className="field"
          >
            <option value="all">All Students</option>
            {classOptions.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <p className="mb-3 text-sm font-semibold">
          {visible.length} badge{visible.length === 1 ? "" : "s"} ready to print
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          {visible.slice(0, 8).map((student) => (
            <PrintBadgeCard
              key={student.id}
              student={student}
              schoolName={schoolProfile.school_name}
            />
          ))}
        </div>
        {visible.length > 8 ? (
          <p className="mt-3 text-sm text-muted">
            Preview shows the first 8 cards. Print includes all {visible.length} badges.
          </p>
        ) : null}

        <div className="mt-4 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            className="tap rounded-2xl border border-slate-200 font-semibold text-plum transition hover:bg-slate-50"
          >
            Close
          </button>
          <button
            type="button"
            disabled={visible.length === 0}
            onClick={() => window.print()}
            className="tap flex items-center justify-center gap-2 rounded-2xl bg-plum font-semibold text-white transition hover:bg-plum-dark disabled:opacity-60"
          >
            <Printer className="h-4 w-4" />
            Print / Save as PDF
          </button>
        </div>
      </div>

      {mounted
        ? createPortal(
            <div id="print-batch-badges" className="print-only hidden bg-white">
              <div className="badge-print-grid">
                {visible.map((student) => (
                  <PrintBadgeCard
                    key={student.id}
                    student={student}
                    schoolName={schoolProfile.school_name}
                    compact
                  />
                ))}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

function PrintBadgeCard({
  student,
  schoolName,
  compact = false,
}: {
  student: Student;
  schoolName: string;
  compact?: boolean;
}) {
  return (
    <article
      className={`badge-print-card rounded-2xl border border-slate-200 bg-white text-center ${
        compact ? "p-3" : "p-4 shadow-sm"
      }`}
    >
      <div className="flex justify-center">
        <ParentEaseLogo
          variant="default"
          className={compact ? "h-6 w-auto object-contain" : "h-8 w-auto object-contain"}
        />
      </div>
      <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-coral">
        School Safety & Care
      </p>
      <p className="mt-1 text-xs font-semibold text-navy">{schoolName}</p>
      <div className="my-2 flex justify-center">
        <QRCodeSVG
          value={student.qr_code}
          size={compact ? 92 : 120}
          level="M"
          includeMargin
        />
      </div>
      <h3 className={`font-extrabold text-ink ${compact ? "text-sm" : "text-lg"}`}>
        {student.full_name}
      </h3>
      <p className="mt-1 inline-flex rounded-full bg-plum px-2.5 py-0.5 text-[11px] font-semibold text-white">
        {student.section}
      </p>
      {student.bus_route ? (
        <p className="mt-1 text-[11px] text-muted">Bus: {student.bus_route}</p>
      ) : null}
    </article>
  );
}
