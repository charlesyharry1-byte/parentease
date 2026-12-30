"use client";

import { useEffect } from "react";
import { BulkStudentImport } from "@/components/BulkStudentImport";
import { LoadingState } from "@/components/LoadingState";
import { useData } from "@/lib/data-context";

export default function AdminImportPage() {
  const { ready, refresh } = useData();

  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
  }, [ready, refresh]);

  if (!ready) return <LoadingState label="Opening bulk onboarding…" />;

  return (
    <div className="space-y-4">
      <section className="rounded-[1.5rem] bg-white p-4 shadow-sm">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
          CSV / Excel Bulk Onboarding
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">Import students</h1>
        <p className="mt-1 text-sm text-muted">
          Download the template, set Uses School Bus Pickup & Live Tracking for each
          child, preview the rows, and import a whole class in one pass.
        </p>
      </section>
      <BulkStudentImport />
    </div>
  );
}
