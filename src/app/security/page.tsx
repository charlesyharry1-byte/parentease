"use client";

import { useEffect } from "react";
import { EntranceReceiveScanner } from "@/components/EntranceReceiveScanner";
import { LoadingState } from "@/components/LoadingState";
import { useData } from "@/lib/data-context";

export default function SecurityEntrancePage() {
  const { ready, students, refresh } = useData();

  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
    const timer = window.setInterval(() => {
      void refresh({ silent: true });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [ready, refresh]);

  if (!ready) return <LoadingState label="Opening gate security…" />;

  return (
    <div className="space-y-4">
      <section className="rounded-[1.5rem] bg-gradient-to-br from-[#0D9488] to-[#3B0764] p-4 text-white shadow-md lg:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">
          Gate Security
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">Morning entrance scanner</h1>
        <p className="mt-1 text-sm text-white/80">
          Scan arrivals and bus-to-gate handovers. Green confirmations stay on screen
          without pausing the queue.
        </p>
      </section>

      <EntranceReceiveScanner scannerId="security-entrance-qr" students={students} />
    </div>
  );
}
