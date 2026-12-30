"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { Phone, QrCode } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { LoadingState } from "@/components/LoadingState";
import { ParentAcknowledgeButton } from "@/components/parent/ParentAcknowledgeButton";
import { ParentAlertPreferences } from "@/components/parent/ParentAlertPreferences";
import { ParentEaseLogo } from "@/components/ParentEaseLogo";
import { custodyBanner, isOnSchoolBus, isSignedOffBus } from "@/lib/custody";
import { formatCoord, secondsAgo } from "@/lib/bus-gps";
import { useData } from "@/lib/data-context";
import { formatTime } from "@/lib/format";
import { useParentPortal } from "@/lib/parent-portal-context";
import { buildParentTimeline, type TimelineItem } from "@/lib/parent-timeline";
import { getBusTripForRoute } from "@/lib/store";
import type { BusTrip } from "@/lib/types";

const BusLiveMap = dynamic(
  () => import("@/components/BusLiveMap").then((mod) => mod.BusLiveMap),
  { ssr: false },
);

export default function ParentLivePage() {
  const { ready, scanLogs, careLogs, notify, schoolProfile, refresh, staff } = useData();
  const { selected, ready: portalReady } = useParentPortal();
  const [timelineState, setTimelineState] = useState<{
    studentId: string;
    items: TimelineItem[];
  }>({ studentId: "", items: [] });
  const [tripState, setTripState] = useState<{
    route: string;
    trip: BusTrip | null;
  }>({ route: "", trip: null });
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
  }, [ready, refresh]);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    void buildParentTimeline(selected)
      .then((result) => {
        if (!cancelled) {
          setTimelineState({ studentId: selected.id, items: result.timeline });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          notify(
            err instanceof Error ? err.message : "Could not load today’s live timeline.",
            "error",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selected, scanLogs, careLogs, notify]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const route = selected?.uses_school_bus ? selected?.bus_route?.trim() : "";
    if (!route) return;
    const watchedRoute = route;
    let cancelled = false;
    async function loadTrip() {
      const next = await getBusTripForRoute(watchedRoute, true);
      if (!cancelled) setTripState({ route: watchedRoute, trip: next });
    }
    void loadTrip();
    const timer = window.setInterval(() => {
      void loadTrip();
    }, 2000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [selected?.bus_route, selected?.custody_status, selected?.uses_school_bus]);

  const studentScans = useMemo(
    () => (selected ? scanLogs.filter((log) => log.student_id === selected.id) : []),
    [scanLogs, selected],
  );

  if (!ready || !portalReady) return <LoadingState label="Opening the live parent portal…" />;

  if (!selected) {
    return (
      <EmptyState
        icon={QrCode}
        title="No linked children"
        copy="This WhatsApp number is not on the student register."
      />
    );
  }

  const timeline =
    timelineState.studentId === selected.id ? timelineState.items : [];
  const trip =
    selected.bus_route && tripState.route === selected.bus_route
      ? tripState.trip
      : null;
  const childOnBus = isOnSchoolBus(selected.custody_status);
  const showLiveMap = Boolean(
    childOnBus && trip?.is_active && trip.latitude != null && trip.longitude != null,
  );
  const signedOffBus = isSignedOffBus(selected.custody_status);
  const drivers = staff.filter((account) => account.role === "driver");
  const driver =
    drivers.find(
      (account) =>
        selected.bus_route &&
        account.bus_route?.toLowerCase() === selected.bus_route.toLowerCase(),
    ) || drivers[0];
  const driverPhone = driver?.phone || null;
  const updatedAgo = secondsAgo(trip?.last_updated, now);

  return (
    <div className="space-y-4">
      <section className="rounded-[1.5rem] bg-gradient-to-br from-[#3B0764] to-[#0D9488] p-4 text-white shadow-md">
        <div className="flex items-center gap-3">
          <ParentEaseLogo variant="neutral" />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">
              Live Custody & Today&apos;s Timeline
            </p>
            <p className="text-sm font-semibold leading-5 text-white">
              {schoolProfile.school_name}
            </p>
          </div>
        </div>
        <h1 className="mt-3 text-2xl font-extrabold">Where is my child?</h1>
      </section>

      <section className="rounded-[1.5rem] bg-[#0D9488] p-4 text-white shadow-md">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/75">
          Live custody
        </p>
        <h2 className="mt-1 text-xl font-extrabold">{selected.full_name}</h2>
        <p className="mt-2 text-sm leading-6">{custodyBanner(selected, studentScans)}</p>
        <p className="mt-2 text-xs text-white/80">
          Responsible now: {selected.last_custody_holder || "Parent / Home"}
          {selected.last_custody_at ? ` · ${formatTime(selected.last_custody_at)}` : ""}
        </p>
      </section>

      {showLiveMap && trip?.latitude != null && trip.longitude != null ? (
        <section className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
                Live school bus
              </p>
              <h3 className="mt-1 font-extrabold">{selected.full_name} is on the bus</h3>
            </div>
            <span className="rounded-full bg-[#0D9488] px-2.5 py-1 text-[11px] font-semibold text-white">
              Last updated {updatedAgo ?? 0} second{updatedAgo === 1 ? "" : "s"} ago
            </span>
          </div>
          <BusLiveMap latitude={trip.latitude} longitude={trip.longitude} />
          <p className="text-sm text-muted">
            {formatCoord(trip.latitude)}, {formatCoord(trip.longitude)}
            {trip.speed_kmh != null ? ` · ${trip.speed_kmh} km/h` : ""}
          </p>
          {driverPhone ? (
            <a
              href={`tel:${driverPhone}`}
              className="tap flex w-full items-center justify-center gap-2 rounded-2xl bg-[#3B0764] font-semibold text-white"
            >
              <Phone className="h-4 w-4" />
              Call Bus Driver
            </a>
          ) : (
            <button
              type="button"
              onClick={() =>
                notify("The bus driver’s phone number is not on file yet.", "error")
              }
              className="tap flex w-full items-center justify-center gap-2 rounded-2xl bg-[#3B0764] font-semibold text-white"
            >
              <Phone className="h-4 w-4" />
              Call Bus Driver
            </button>
          )}
        </section>
      ) : signedOffBus ? (
        <section className="rounded-[1.5rem] bg-emerald-600 p-4 text-white shadow-sm">
          <p className="text-sm font-extrabold">
            ✅ Dropped Off & Signed Out of Bus at{" "}
            {selected.last_custody_at ? formatTime(selected.last_custody_at) : "just now"} — Live
            Tracking Ended
          </p>
        </section>
      ) : childOnBus ? (
        <section className="rounded-[1.5rem] bg-white p-4 text-sm text-muted shadow-sm">
          Waiting for the school bus to publish a live GPS location.
        </section>
      ) : null}

      <section className="rounded-[1.5rem] bg-white p-4 shadow-sm">
        <h3 className="mb-2 font-bold">Today&apos;s Care & Scan Timeline</h3>
        {timeline.length === 0 ? (
          <p className="rounded-2xl bg-teal-50 px-3 py-3 text-sm text-teal-900">
            No bus, gate, or care updates yet today.
          </p>
        ) : (
          <ol className="space-y-2">
            {timeline.map((item) => (
              <li
                key={item.id}
                className={`rounded-2xl px-3 py-2 ${
                  item.tone === "coral"
                    ? "bg-rose-50"
                    : item.tone === "amber"
                      ? "bg-orange-50"
                      : "bg-teal-50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold">{item.title}</p>
                  <span className="text-xs text-muted">{formatTime(item.at)}</span>
                </div>
                <p className="mt-1 text-sm">{item.detail}</p>
                <ParentAcknowledgeButton
                  source={item.source}
                  logId={item.log_id}
                  acknowledged={item.parent_acknowledged}
                  acknowledgedAt={item.acknowledged_at}
                  onAcknowledged={() => {
                    void refresh({ silent: true });
                  }}
                />
              </li>
            ))}
          </ol>
        )}
      </section>

      <ParentAlertPreferences />
    </div>
  );
}
