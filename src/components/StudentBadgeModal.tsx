"use client";

import { QRCodeSVG } from "qrcode.react";
import { Printer, X } from "lucide-react";
import { ParentEaseLogo } from "./ParentEaseLogo";
import { useData } from "@/lib/data-context";
import type { Student } from "@/lib/types";

type Props = {
  student: Student;
  onClose: () => void;
};

export function StudentBadgeModal({ student, onClose }: Props) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-navy/60 p-3 sm:items-center">
      <div className="no-print w-full max-w-md rounded-2xl border border-slate-200/70 bg-white p-5 shadow-md">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink">Student ID Badge</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 transition hover:bg-slate-100"
            aria-label="Close badge"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <BadgeCard student={student} />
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
            onClick={() => window.print()}
            className="tap flex items-center justify-center gap-2 rounded-2xl bg-plum font-semibold text-white transition hover:bg-plum-dark"
          >
            <Printer className="h-4 w-4" />
            Print ID Badge
          </button>
        </div>
      </div>

      <div id="print-badge" className="print-only hidden bg-white">
        <BadgeCard student={student} />
      </div>
    </div>
  );
}

function BadgeCard({ student }: { student: Student }) {
  const { schoolProfile } = useData();
  return (
    <div className="mx-auto w-full max-w-sm rounded-2xl border border-slate-200/70 bg-white p-5 text-center shadow-md">
      <div className="flex flex-col items-center justify-center">
        <ParentEaseLogo variant="default" className="h-10 w-auto object-contain" />
      </div>
      <p className="mt-3 text-xs font-semibold uppercase tracking-[0.18em] text-coral">
        School Safety & Care
      </p>
      <p className="mt-1 text-sm font-semibold text-navy">{schoolProfile.school_name}</p>
      {schoolProfile.neighborhood ? (
        <p className="mt-0.5 text-xs text-muted">{schoolProfile.neighborhood}</p>
      ) : null}
      <div className="my-4 flex justify-center">
        <QRCodeSVG value={student.qr_code} size={168} level="M" includeMargin />
      </div>
      <h3 className="text-2xl font-extrabold text-ink">{student.full_name}</h3>
      <p className="mt-2 inline-flex rounded-full bg-plum px-3 py-1 text-sm font-semibold text-white">
        {student.section}
      </p>
      <p className="mt-3 font-mono text-sm text-muted">{student.qr_code}</p>
      {student.bus_route ? (
        <p className="mt-1 text-sm text-muted">Bus: {student.bus_route}</p>
      ) : null}
    </div>
  );
}
