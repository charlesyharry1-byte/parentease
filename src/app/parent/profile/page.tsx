"use client";

import { useEffect } from "react";
import { UserRound } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { LoadingState } from "@/components/LoadingState";
import { useData } from "@/lib/data-context";
import { formatNaira } from "@/lib/format";
import { useParentPortal } from "@/lib/parent-portal-context";

export default function ParentProfilePage() {
  const { ready, refresh } = useData();
  const { selected, ready: portalReady } = useParentPortal();

  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
  }, [ready, refresh]);

  if (!ready || !portalReady) return <LoadingState label="Opening the child profile…" />;

  if (!selected) {
    return (
      <EmptyState
        icon={UserRound}
        title="No linked children"
        copy="This WhatsApp number is not on the student register."
      />
    );
  }

  const busTier = selected.uses_school_bus;

  return (
    <div className="space-y-4">
      <section className="rounded-[1.5rem] bg-white p-4 shadow-sm">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
          Child Profile & Pickup Guardians
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">{selected.full_name}</h1>
        <p className="mt-1 text-sm text-muted">
          {selected.section}
          {selected.bus_route ? ` · ${selected.bus_route}` : ""}
        </p>
      </section>

      <section className="space-y-2 rounded-[1.5rem] bg-white p-4 shadow-sm">
        <h2 className="font-bold">Active ParentEase tier</h2>
        <p className="text-lg font-extrabold text-[#3B0764]">
          {busTier ? "Bus Tracking" : "Standard"}
        </p>
        <p className="text-sm text-muted">{selected.subscription_tier}</p>
        <p className="text-sm">
          Termly ParentEase subscription {formatNaira(selected.subscription_fee)}
        </p>
        <p className="text-sm text-muted">
          {busTier
            ? "This child is on the school bus pickup and live tracking tier."
            : "This child is on the Standard Care and Gate tier."}
        </p>
      </section>

      <section className="space-y-2 rounded-[1.5rem] bg-white p-4 shadow-sm">
        <h2 className="font-bold">Authorized pickup guardians</h2>
        <div className="rounded-2xl bg-[#F8F5FF] px-3 py-3">
          <p className="font-semibold">{selected.parent_name}</p>
          <p className="text-sm text-muted">Primary parent · {selected.parent_whatsapp}</p>
        </div>
        {selected.authorized_pickups.length === 0 ? (
          <p className="text-sm text-muted">No extra guardians are on file yet.</p>
        ) : (
          selected.authorized_pickups.map((person, index) => (
            <div key={`${person.phone}-${index}`} className="rounded-2xl bg-[#F8F5FF] px-3 py-3">
              <p className="font-semibold">{person.name || "Guardian"}</p>
              <p className="text-sm text-muted">
                {person.relationship || "Authorized pickup"} · {person.phone}
              </p>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
