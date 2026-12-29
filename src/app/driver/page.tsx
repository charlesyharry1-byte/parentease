"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Bus, School, Home } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { LoadingState } from "@/components/LoadingState";
import { RequireRole } from "@/components/RequireRole";
import { CUSTODY } from "@/lib/constants";
import { custodyTone } from "@/lib/custody";
import { useAuth } from "@/lib/auth-context";
import { useData } from "@/lib/data-context";
import { tapHaptic } from "@/lib/session";
import { findStudentByQr } from "@/lib/store";
import type { Student } from "@/lib/types";
import {
  afternoonBusMessage,
  busBoardingMessage,
  gateHandoverMessage,
  homeDropOffMessage,
} from "@/lib/whatsapp";

const QrScanner = dynamic(
  () => import("@/components/QrScanner").then((mod) => mod.QrScanner),
  { ssr: false },
);

export default function DriverPage() {
  return (
    <RequireRole roles={["driver"]}>
      <DriverModule />
    </RequireRole>
  );
}

function DriverModule() {
  const { session } = useAuth();
  const { ready, students, recordCustody, showWhatsApp, notify, refresh } = useData();
  const [selectedId, setSelectedId] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
  }, [ready, refresh]);

  const routeStudents = useMemo(() => {
    const withBus = students.filter((student) => student.bus_route);
    if (!session?.bus_route) return withBus;
    const matched = withBus.filter(
      (student) =>
        student.bus_route?.toLowerCase() === session.bus_route?.toLowerCase(),
    );
    return matched.length ? matched : withBus;
  }, [students, session]);

  const selected = routeStudents.find((student) => student.id === selectedId) || null;

  const onScan = useCallback(
    (code: string) => {
      const match = findStudentByQr(students, code);
      if (!match) {
        notify("That QR badge is not on the live student register.", "error");
        return;
      }
      setSelectedId(match.id);
    },
    [students, notify],
  );

  async function runAction(
    student: Student,
    action: Parameters<typeof recordCustody>[0]["action"],
    status: string,
    title: string,
    buildMessage: (at: string) => string,
  ) {
    tapHaptic();
    setBusy(true);
    try {
      const result = await recordCustody({
        student_id: student.id,
        action,
        status,
        holder: session?.name || "School Bus Driver",
      });
      showWhatsApp({
        toName: student.parent_name,
        toPhone: student.parent_whatsapp,
        title,
        message: buildMessage(result.log.created_at),
      });
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <LoadingState label="Loading today’s bus route…" />;

  return (
    <div className="space-y-4">
      <section className="rounded-[1.5rem] bg-gradient-to-br from-[#3B0764] to-[#0D9488] p-4 text-white shadow-md lg:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">
          Bus Driver Module
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">Custody on the route</h1>
        <p className="mt-1 text-sm text-white/80">
          {session?.bus_route || "All school buses"} · {routeStudents.length} children
        </p>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-4">
      <QrScanner onScan={onScan} hint="Scan a student badge onto the bus" />

      {routeStudents.length === 0 ? (
        <EmptyState
          icon={Bus}
          title="No bus students yet"
          copy="Ask admin to assign a bus route when enrolling a child."
        />
      ) : (
        <div className="grid gap-3">
          {routeStudents.map((student) => {
            const active = student.id === selectedId;
            const tone = custodyTone(student.custody_status);
            return (
              <button
                key={student.id}
                type="button"
                onClick={() => {
                  tapHaptic();
                  setSelectedId(student.id);
                }}
                className={`tap w-full rounded-[1.4rem] p-4 text-left shadow-sm ${
                  active ? "bg-[#3B0764] text-white" : "bg-white text-ink"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-extrabold">{student.full_name}</p>
                    <p className={`text-sm ${active ? "text-white/75" : "text-muted"}`}>
                      {student.section} · {student.bus_route}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      tone === "coral"
                        ? "bg-[#F97316] text-white"
                        : "bg-[#0D9488] text-white"
                    }`}
                  >
                    {student.custody_status}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
      </div>

      {selected ? (
        <section className="space-y-2 rounded-[1.5rem] bg-white p-4 shadow-sm lg:sticky lg:top-28">
          <h2 className="text-lg font-extrabold">{selected.full_name}</h2>
          <p className="text-sm text-muted">
            Holder: {selected.last_custody_holder || "Not yet handed over"}
          </p>
          <ActionButton
            disabled={busy}
            tone="bg-[#0D9488]"
            icon={Bus}
            label="Scan onto Bus (Morning Pickup)"
            onClick={() =>
              void runAction(
                selected,
                "morning_bus_pickup",
                CUSTODY.busMorning,
                "Morning Bus Pickup",
                (at) => busBoardingMessage(selected, at, session?.name),
              )
            }
          />
          <ActionButton
            disabled={busy}
            tone="bg-[#3B0764]"
            icon={School}
            label="Handover at School Gate (Drop-Off)"
            onClick={() =>
              void runAction(
                selected,
                "bus_gate_handover",
                CUSTODY.gateHandover,
                "Gate Handover",
                (at) =>
                  gateHandoverMessage(selected, at, session?.name || "School Bus Driver"),
              )
            }
          />
          <ActionButton
            disabled={busy}
            tone="bg-[#F97316]"
            icon={Bus}
            label="Afternoon Bus Boarding"
            onClick={() =>
              void runAction(
                selected,
                "afternoon_bus_boarding",
                CUSTODY.busAfternoon,
                "Afternoon Bus Boarding",
                (at) =>
                  afternoonBusMessage(selected, at, session?.name || "School Bus Driver"),
              )
            }
          />
          <ActionButton
            disabled={busy}
            tone="bg-emerald-600"
            icon={Home}
            label="Home Drop-Off Handover"
            onClick={() =>
              void runAction(
                selected,
                "home_dropoff",
                CUSTODY.droppedHome,
                "Home Drop-Off",
                (at) =>
                  homeDropOffMessage(selected, at, session?.name || "School Bus Driver"),
              )
            }
          />
        </section>
      ) : (
        <section className="hidden rounded-[1.5rem] bg-white p-6 text-sm text-muted shadow-sm lg:block">
          Select a child or scan a badge to record the next custody handover.
        </section>
      )}
      </div>
    </div>
  );
}

function ActionButton({
  label,
  tone,
  icon: Icon,
  disabled,
  onClick,
}: {
  label: string;
  tone: string;
  icon: typeof Bus;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`tap flex w-full items-center justify-center gap-2 rounded-2xl px-3 text-sm font-bold text-white shadow-sm disabled:opacity-60 ${tone}`}
    >
      <Icon className="h-5 w-5" />
      {label}
    </button>
  );
}
