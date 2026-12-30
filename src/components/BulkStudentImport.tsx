"use client";

import { useRef, useState, type DragEvent } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import {
  downloadStudentCsvTemplate,
  parseStudentSpreadsheet,
  type BulkParseResult,
} from "@/lib/bulk-students";
import { useData } from "@/lib/data-context";
import { tapHaptic } from "@/lib/session";

export function BulkStudentImport() {
  const { createStudentsBulk } = useData();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<BulkParseResult | null>(null);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    tapHaptic();
    setParsing(true);
    setError(null);
    setPreview(null);
    setFileName(file.name);
    try {
      const result = await parseStudentSpreadsheet(file);
      setPreview(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read that file.");
    } finally {
      setParsing(false);
    }
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    void handleFile(event.dataTransfer.files[0]);
  }

  async function onConfirm() {
    if (!preview) return;
    const students = preview.rows.filter((row) => row.valid).map((row) => row.input);
    if (students.length === 0) {
      setError("Fix the highlighted rows before importing.");
      return;
    }
    tapHaptic();
    setImporting(true);
    setError(null);
    try {
      await createStudentsBulk(students);
      setPreview(null);
      setFileName(null);
      if (inputRef.current) inputRef.current.value = "";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not import the students.");
    } finally {
      setImporting(false);
    }
  }

  return (
    <section
      id="bulk-import"
      className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm"
    >
      <div className="flex items-start gap-2">
        <FileSpreadsheet className="mt-0.5 h-5 w-5 text-[#3B0764]" />
        <div>
          <h2 className="text-lg font-bold">Bulk Import Students (CSV / Excel)</h2>
          <p className="text-sm text-muted">
            Download the sample template, fill it on a school computer, then drop the
            .csv, .xlsx, or .xls file here to onboard a whole class at once.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          tapHaptic();
          downloadStudentCsvTemplate();
        }}
        className="tap flex w-full items-center justify-center gap-2 rounded-2xl bg-[#F5F3FF] font-semibold text-[#3B0764]"
      >
        <Download className="h-4 w-4" />
        Download Sample Template (.csv)
      </button>

      <label
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-[1.4rem] border-2 border-dashed px-4 py-6 text-center ${
          dragging
            ? "border-[#0D9488] bg-[#CCFBF1]"
            : "border-[#3B0764]/20 bg-[#F8F5FF]"
        }`}
      >
        <Upload className="h-6 w-6 text-[#3B0764]" />
        <p className="mt-2 font-semibold">
          {parsing ? "Reading spreadsheet…" : "Drop CSV or Excel file here"}
        </p>
        <p className="mt-1 text-sm text-muted">
          {fileName || "or tap to choose a file from this computer"}
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.xlsx,.xls,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="sr-only"
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />
      </label>

      {error ? <p className="text-sm text-rose-600">{error}</p> : null}

      {preview ? (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <PreviewStat label="Ready" value={String(preview.validCount)} />
            <PreviewStat label="Warnings" value={String(preview.warningCount)} />
            <PreviewStat label="Blocked" value={String(preview.errorCount)} />
          </div>
          <p className="text-sm font-semibold">
            {preview.validCount} valid student{preview.validCount === 1 ? "" : "s"} ready
            to import
          </p>
          <div className="max-h-80 overflow-auto rounded-2xl border border-slate-200">
            <table className="min-w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#F8F5FF] text-[11px] uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-3 py-2">Row</th>
                  <th className="px-3 py-2">Student</th>
                  <th className="px-3 py-2">Class</th>
                  <th className="px-3 py-2">Bus tier</th>
                  <th className="px-3 py-2">Parent WhatsApp</th>
                  <th className="px-3 py-2">Notes</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((row) => (
                  <tr
                    key={`${row.rowNumber}-${row.input.full_name}`}
                    className={
                      !row.valid
                        ? "bg-rose-50"
                        : row.warnings.length > 0
                          ? "bg-amber-50"
                          : "bg-white"
                    }
                  >
                    <td className="px-3 py-2 font-semibold">{row.rowNumber}</td>
                    <td className="px-3 py-2">{row.input.full_name || "—"}</td>
                    <td className="px-3 py-2">{row.input.class_section || "—"}</td>
                    <td className="px-3 py-2">
                      {row.input.uses_school_bus
                        ? "School Bus Pickup & Live Tracking"
                        : "Standard"}
                    </td>
                    <td className="px-3 py-2 font-mono">
                      {row.input.parent_whatsapp || "—"}
                    </td>
                    <td className="px-3 py-2 text-muted">
                      {[...row.errors, ...row.warnings].join(" ") || "Ready"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            type="button"
            disabled={importing || preview.validCount === 0}
            onClick={() => void onConfirm()}
            className="tap w-full rounded-2xl bg-[#3B0764] font-semibold text-white disabled:opacity-60"
          >
            {importing
              ? "Importing students…"
              : `Confirm & Import All ${preview.validCount} Students`}
          </button>
        </div>
      ) : null}
    </section>
  );
}

function PreviewStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-[#F8F5FF] px-3 py-3">
      <p className="text-lg font-extrabold text-[#3B0764]">{value}</p>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
        {label}
      </p>
    </div>
  );
}
