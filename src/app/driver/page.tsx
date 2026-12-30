"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Bus, Home, MapPinned } from "lucide-react";
import { LoadingState } from "@/components/LoadingState";
import { CUSTODY } from "@/lib/constants";
import {
  isOnAfternoonBus,
  isOnMorningBus,
  isOnSchoolBus,
} from "@/lib/custody";
import { useAuth } from "@/lib/auth-context";
import { formatCoord } from "@/lib/bus-gps";
import { useData } from "@/lib/data-context";
import { driverRouteName, studentsForDriverRoute } from "@/lib/driver-route";
import { tapHaptic } from "@/lib/session";
import { findStudentByQr } from "@/lib/store";
import type { Student } from "@/lib/types";
import { useDriverGps } from "@/lib/use-driver-gps";
import {
  afternoonBusMessage,
  busBoardingMessage,
  homeDropOffMessage,
} from "@/lib/whatsapp";

const QrScanner = dynamic(
  () => import("@/components/QrScanner").then((mod) => mod.QrScanner),
  { ssr: false },
);

type RouteMode = "morning" | "afternoon";

export default function DriverRoutePage() {
  const { session } = useAuth();
  const { ready, students, recordCustody, showWhatsApp, notify, refresh } = useData();
  const [selectedId, setSelectedId] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<RouteMode>("morning");

  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
    const timer = window.setInterval(() => {
      void refresh({ silent: true });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [ready, refresh]);

  const routeStudents = useMemo(
    () => studentsForDriverRoute(students, session?.bus_route),
    [students, session],
  );

  const selected = routeStudents.find((student) => student.id === selectedId) || null;
  const onBoardStudents = useMemo(
    () =>
      routeStudents.filter((student) =>
        mode === "morning"
          ? isOnMorningBus(student.custody_status)
          : isOnAfternoonBus(student.custody_status),
      ),
    [mode, routeStudents],
  );
  const onBoardCount = onBoardStudents.length;
  const gpsOnBoardCount = routeStudents.filter((student) =>
    isOnSchoolBus(student.custody_status),
  ).length;
  const routeName = driverRouteName(students, session?.bus_route);

  const { tracking, simulating, endedBanner, fix, simulateAbujaRoute } = useDriverGps({
    routeName,
    driverName: session?.name || "School Bus Driver",
    onBoardCount: gpsOnBoardCount,
    notify,
  });

  const onScan = useCallback(
    (code: string) => {
      const match = findStudentByQr(students, code);
      if (!match) {
        notify("That QR badge is not on the live student register.", "error");
        return;
      }
      if (!match.uses_school_bus) {
        notify("This child is on the Standard tier and is not on the bus manifest.", "error");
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
        scanLogId: result.log.id,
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
          Active Bus Route
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">Boarding & drop-off scanner</h1>
        <p className="mt-1 text-sm text-white/80">
          {session?.bus_route || "All school buses"} · {onBoardCount} on board
        </p>
      </section>

      <section className="rounded-[1.5rem] bg-white p-2 shadow-sm">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              tapHaptic();
              setMode("morning");
            }}
            className={`tap rounded-2xl px-3 text-sm font-bold ${
              mode === "morning" ? "bg-[#3B0764] text-white" : "bg-[#F5F3FF] text-[#3B0764]"
            }`}
          >
            Morning Route
          </button>
          <button
            type="button"
            onClick={() => {
              tapHaptic();
              setMode("afternoon");
            }}
            className={`tap rounded-2xl px-3 text-sm font-bold ${
              mode === "afternoon"
                ? "bg-[#3B0764] text-white"
                : "bg-[#F5F3FF] text-[#3B0764]"
            }`}
          >
            Afternoon Return Trip
          </button>
        </div>
      </section>

      {mode === "morning" ? (
        <section className="rounded-[1.5rem] bg-amber-50 p-4 text-sm font-semibold text-amber-950 shadow-sm">
          School entrance staff scan each badge on arrival. The on-board count drops
          as children leave your bus at the gate.
        </section>
      ) : null}

      {endedBanner ? (
        <section className="rounded-[1.5rem] bg-emerald-600 p-4 text-white shadow-sm">
          <p className="text-sm font-extrabold">
            All Students Safely Dropped Off — Live GPS Tracking Automatically Ended
          </p>
        </section>
      ) : null}

      <section className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
              Custody-locked GPS
            </p>
            <h2 className="mt-1 text-lg font-extrabold">
              {tracking ? "Live GPS broadcasting" : "GPS idle until first boarding"}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {onBoardCount} student{onBoardCount === 1 ? "" : "s"} currently on {routeName}.
              Tracking starts on the first boarding and ends when the last child is signed off.
            </p>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold text-white ${
              tracking ? "bg-[#0D9488]" : "bg-slate-400"
            }`}
          >
            {tracking ? (simulating ? "Simulating" : "Live") : "Off"}
          </span>
        </div>
        {fix ? (
          <p className="rounded-2xl bg-teal-50 px-3 py-2 text-sm text-teal-950">
            {formatCoord(fix.latitude)}, {formatCoord(fix.longitude)} · {fix.speed_kmh} km/h
          </p>
        ) : null}
        {onBoardCount > 0 ? (
          <button
            type="button"
            onClick={() => {
              tapHaptic();
              simulateAbujaRoute();
            }}
            className="tap flex w-full items-center justify-center gap-2 rounded-2xl bg-[#3B0764] px-3 text-sm font-bold text-white shadow-sm"
          >
            <MapPinned className="h-5 w-5" />
            Simulate Abuja Route Movement
          </button>
        ) : null}
      </section>

      <section className="rounded-[1.5rem] bg-white p-4 shadow-sm">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
          Live roster
        </p>
        <h2 className="mt-1 text-2xl font-extrabold">
          Students Currently On Board: {onBoardCount}
        </h2>
        <p className="mt-1 text-sm text-muted">
          This count refreshes every 4 seconds as entrance staff scan children off the bus.
        </p>
        {onBoardStudents.length === 0 ? (
          <p className="mt-3 rounded-2xl bg-teal-50 px-3 py-3 text-sm text-teal-950">
            No students are currently on board.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {onBoardStudents.map((student) => (
              <li
                key={student.id}
                className="rounded-2xl bg-[#F8F5FF] px-3 py-2 text-sm font-semibold"
              >
                {student.full_name} · {student.custody_status}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <QrScanner
          scannerId="driver-qr-reader"
          onScan={onScan}
          hint={
            mode === "morning"
              ? "Scan a student badge onto the bus"
              : "Scan a student badge for the afternoon trip"
          }
        />

        {selected ? (
          <section className="space-y-2 rounded-[1.5rem] bg-white p-4 shadow-sm lg:sticky lg:top-28">
            <h2 className="text-lg font-extrabold">{selected.full_name}</h2>
            <p className="text-sm text-muted">
              {selected.custody_status} · Holder: {selected.last_custody_holder || "Not yet handed over"}
            </p>
            {mode === "morning" ? (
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
            ) : (
              <>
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
                  label="Home Drop-Off Sign-Out"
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
              </>
            )}
          </section>
        ) : (
          <section className="rounded-[1.5rem] bg-white p-6 text-sm text-muted shadow-sm">
            Scan a badge to record boarding or the afternoon home drop-off. The full
            route directory lives on the Manifest tab.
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
