"use client";

import dynamic from "next/dynamic";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useMemo, useState } from "react";
import { Phone, QrCode, Share2, Wallet } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { LoadingState } from "@/components/LoadingState";
import { ParentEaseLogo } from "@/components/ParentEaseLogo";
import { RequireRole } from "@/components/RequireRole";
import { classBand, isSelfDismissEligible } from "@/lib/class-level";
import { SCAN_ACTION_LABELS } from "@/lib/constants";
import { custodyBanner, isOnSchoolBus, isSignedOffBus } from "@/lib/custody";
import { formatCoord, secondsAgo } from "@/lib/bus-gps";
import { useAuth } from "@/lib/auth-context";
import { useData } from "@/lib/data-context";
import { formatNaira, formatTime } from "@/lib/format";
import { tapHaptic } from "@/lib/session";
import {
  findStudentsByWhatsApp,
  getBusTripForRoute,
  listStudentCareLogs,
  listStudentScanLogs,
  pickupPassQrValue,
} from "@/lib/store";
import type { BusTrip, CareLog, PickupPass, ScanLog, Student } from "@/lib/types";
import { pickupPassMessage } from "@/lib/whatsapp";

const BusLiveMap = dynamic(
  () => import("@/components/BusLiveMap").then((mod) => mod.BusLiveMap),
  { ssr: false },
);

type TimelineItem = {
  id: string;
  at: string;
  title: string;
  detail: string;
  tone: "teal" | "coral" | "amber";
};

function careTimelineTitle(log: CareLog): string {
  if (log.urgent) return "🚨 Sick-Bay Alert";
  if (log.category === "digest") return "🌙 Daily Care Digest";
  if (log.category === "feeding") return "🍼 Feeding";
  if (log.action.toLowerCase().includes("nap") || log.action.includes("😴") || log.action.includes("☀️")) {
    return "😴 Sleep";
  }
  if (
    log.action.toLowerCase().includes("diaper") ||
    log.action.toLowerCase().includes("potty") ||
    log.action.includes("🧷") ||
    log.action.includes("💩") ||
    log.action.includes("🚽")
  ) {
    return "🧷 Hygiene";
  }
  if (log.category === "health") return "🌡️ Health";
  if (log.category === "mood_learning") return "😊 Mood";
  if (log.category === "academics") return "📚 Academics";
  if (log.category === "attendance") return "✅ Attendance";
  if (log.category === "conduct") return "😊 Conduct";
  if (log.category === "welfare") return "🍱 Welfare";
  if (log.category === "exeat") return "🚪 Mid-Day Exeat";
  return "Care Update";
}

function careSnapshot(student: Student, logs: CareLog[]) {
  const care = logs.filter((log) => log.category !== "digest");
  const band = classBand(student.section);
  if (band === "creche") {
    const feeding = care.filter((log) => log.category === "feeding").length;
    const naps = care.filter(
      (log) =>
        log.action.toLowerCase().includes("nap") ||
        log.action.includes("😴") ||
        log.action.includes("☀️"),
    ).length;
    const hygiene = care.filter(
      (log) =>
        log.action.toLowerCase().includes("diaper") ||
        log.action.toLowerCase().includes("potty"),
    ).length;
    return [
      { emoji: "🍼", label: `${feeding} feeds` },
      { emoji: "😴", label: `${naps} nap logs` },
      { emoji: "🧷", label: `${hygiene} hygiene` },
    ];
  }
  const academics = care.filter(
    (log) => log.category === "academics" || log.category === "attendance",
  ).length;
  const conduct = care.filter((log) => log.category === "conduct").length;
  const welfare = care.filter(
    (log) =>
      log.category === "welfare" ||
      log.category === "health" ||
      log.category === "exeat",
  ).length;
  return [
    { emoji: "📚", label: `${academics} academics` },
    { emoji: "😊", label: `${conduct} conduct` },
    { emoji: "🏥", label: `${welfare} welfare` },
  ];
}

export default function ParentPage() {
  return (
    <RequireRole roles={["parent"]}>
      <ParentModule />
    </RequireRole>
  );
}

function ParentModule() {
  const { session } = useAuth();
  const {
    ready,
    students,
    scanLogs,
    careLogs,
    issuePickupPass,
    settleFees,
    updateSelfDismiss,
    notify,
    showWhatsApp,
    schoolProfile,
    refresh,
    staff,
  } = useData();
  const [children, setChildren] = useState<Student[]>([]);
  const [timelines, setTimelines] = useState<Record<string, TimelineItem[]>>({});
  const [passByStudent, setPassByStudent] = useState<Record<string, PickupPass>>({});
  const [assistantName, setAssistantName] = useState("");
  const [assistantPhone, setAssistantPhone] = useState("+234");
  const [relationship, setRelationship] = useState("Nanny");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [dismissId, setDismissId] = useState<string | null>(null);
  const [tripsByRoute, setTripsByRoute] = useState<Record<string, BusTrip | null>>({});
  const [now, setNow] = useState(() => Date.now());

  const phone = session?.phone || session?.id || "";

  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
  }, [ready, refresh]);

  useEffect(() => {
    if (!phone) return;
    let cancelled = false;
    void (async () => {
      try {
        const matches = await findStudentsByWhatsApp(phone);
        const nextTimelines: Record<string, TimelineItem[]> = {};
        for (const child of matches) {
          nextTimelines[child.id] = await buildTimeline(child);
        }
        if (!cancelled) {
          setChildren(matches);
          setTimelines(nextTimelines);
        }
      } catch (err) {
        if (!cancelled) {
          notify(
            err instanceof Error ? err.message : "Could not load today’s live timeline.",
            "error",
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [phone, students, scanLogs, careLogs, notify]);

  const liveChildren = useMemo(
    () =>
      children.map(
        (child) => students.find((student) => student.id === child.id) || child,
      ),
    [children, students],
  );

  const watchedRoutes = useMemo(
    () =>
      Array.from(
        new Set(
          liveChildren
            .map((child) => child.bus_route?.trim())
            .filter((route): route is string => Boolean(route)),
        ),
      ),
    [liveChildren],
  );

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (watchedRoutes.length === 0) return;
    let cancelled = false;

    async function loadTrips() {
      const next: Record<string, BusTrip | null> = {};
      for (const route of watchedRoutes) {
        next[route] = await getBusTripForRoute(route);
      }
      if (!cancelled) setTripsByRoute(next);
    }

    void loadTrips();
    const timer = window.setInterval(() => {
      void loadTrips();
    }, 2000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [watchedRoutes, students]);

  async function onCreatePass(student: Student) {
    if (!assistantName.trim() || !assistantPhone.trim()) {
      notify("Enter the pickup assistant’s name and phone number.", "error");
      return;
    }
    tapHaptic();
    setBusyId(student.id);
    try {
      const pass = await issuePickupPass(student.id, {
        name: assistantName,
        phone: assistantPhone,
        relationship,
      });
      setPassByStudent((prev) => ({ ...prev, [student.id]: pass }));
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setBusyId(null);
    }
  }

  async function onPay(student: Student) {
    tapHaptic();
    setPayingId(student.id);
    try {
      await settleFees(student.id);
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setPayingId(null);
    }
  }

  async function onToggleSelfDismiss(student: Student) {
    tapHaptic();
    setDismissId(student.id);
    try {
      await updateSelfDismiss(student.id, !student.can_self_dismiss);
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setDismissId(null);
    }
  }

  if (!ready) return <LoadingState label="Opening the live parent portal…" />;

  return (
    <div className="space-y-4">
      <section className="rounded-[1.5rem] bg-gradient-to-br from-[#3B0764] to-[#0D9488] p-4 text-white shadow-md">
        <div className="flex items-center gap-3">
          <ParentEaseLogo variant="neutral" />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">
              Parent Assurance
            </p>
            <p className="text-sm font-semibold leading-5 text-white">
              {schoolProfile.school_name}
            </p>
            {schoolProfile.neighborhood ? (
              <p className="text-xs leading-4 text-white/75">{schoolProfile.neighborhood}</p>
            ) : null}
          </div>
        </div>
        <h1 className="mt-3 text-2xl font-extrabold">Where is my child?</h1>
        <p className="mt-1 text-sm text-white/80">
          Live custody, care digest, pickup pass, and school fees.
        </p>
      </section>

      {liveChildren.length === 0 ? (
        <EmptyState
          icon={QrCode}
          title="No linked children"
          copy="This WhatsApp number is not on the student register."
        />
      ) : null}

      {liveChildren.map((student) => {
        const paid = student.term_fee - student.fee_balance;
        const timeline = timelines[student.id] || [];
        const studentScans = scanLogs.filter((log) => log.student_id === student.id);
        const studentCare = careLogs.filter((log) => log.student_id === student.id);
        const snapshot = careSnapshot(student, studentCare);
        const pass = passByStudent[student.id] || student.active_pickup_pass;
        const trip = student.bus_route ? tripsByRoute[student.bus_route] : null;
        const childOnBus = isOnSchoolBus(student.custody_status);
        const showLiveMap = Boolean(
          childOnBus &&
            trip?.is_active &&
            trip.latitude != null &&
            trip.longitude != null,
        );
        const signedOffBus = isSignedOffBus(student.custody_status);
        const drivers = staff.filter((account) => account.role === "driver");
        const driver =
          drivers.find(
            (account) =>
              student.bus_route &&
              account.bus_route?.toLowerCase() === student.bus_route.toLowerCase(),
          ) || drivers[0];
        const driverPhone = driver?.phone || null;
        const updatedAgo = secondsAgo(trip?.last_updated, now);
        return (
          <article key={student.id} className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-4">
            <section className="rounded-[1.5rem] bg-[#0D9488] p-4 text-white shadow-md">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/75">
                Live custody
              </p>
              <h2 className="mt-1 text-xl font-extrabold">{student.full_name}</h2>
              <p className="mt-2 text-sm leading-6">
                {custodyBanner(student, studentScans)}
              </p>
              <p className="mt-2 text-xs text-white/80">
                Responsible now: {student.last_custody_holder || "Parent / Home"}
                {student.last_custody_at ? ` · ${formatTime(student.last_custody_at)}` : ""}
              </p>
            </section>

            {showLiveMap && trip?.latitude != null && trip.longitude != null ? (
              <section className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
                      Live school bus
                    </p>
                    <h3 className="mt-1 font-extrabold">
                      {student.full_name} is on the bus
                    </h3>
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
                  {student.last_custody_at ? formatTime(student.last_custody_at) : "just now"} — Live
                  Tracking Ended
                </p>
              </section>
            ) : childOnBus ? (
              <section className="rounded-[1.5rem] bg-white p-4 text-sm text-muted shadow-sm">
                Waiting for the school bus to publish a live GPS location.
              </section>
            ) : null}

            <section className="rounded-[1.5rem] bg-white p-4 shadow-sm">
              <h3 className="mb-2 font-bold">Live Care Digest & Timeline</h3>
              <div className="mb-3 grid grid-cols-3 gap-2">
                {snapshot.map((item) => (
                  <div key={item.label} className="rounded-2xl bg-orange-50 px-2 py-2 text-center">
                    <p className="text-lg">{item.emoji}</p>
                    <p className="text-xs font-semibold">{item.label}</p>
                  </div>
                ))}
              </div>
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
                    </li>
                  ))}
                </ol>
              )}
            </section>

            {isSelfDismissEligible(student.section) ? (
              <section className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm">
                <h3 className="font-bold">Allow Unescorted Gate Exit at Closing Time</h3>
                <p className="text-sm text-muted">
                  Upper Primary and Secondary students can leave the gate alone at
                  closing time when this is on. Younger children still need an
                  authorized pickup person or OTP.
                </p>
                <button
                  type="button"
                  disabled={dismissId === student.id}
                  onClick={() => void onToggleSelfDismiss(student)}
                  className={`tap w-full rounded-2xl font-semibold text-white disabled:opacity-60 ${
                    student.can_self_dismiss ? "bg-[#0D9488]" : "bg-[#3B0764]"
                  }`}
                >
                  {dismissId === student.id
                    ? "Saving…"
                    : student.can_self_dismiss
                      ? "Self-dismissal allowed · tap to turn off"
                      : "Turn on unescorted gate exit"}
                </button>
              </section>
            ) : null}
            </div>

            <div className="space-y-4">
            <section className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm">
              <h3 className="font-bold">Create Pickup Assistant QR Pass</h3>
              <input
                value={assistantName}
                onChange={(e) => setAssistantName(e.target.value)}
                className="field"
                placeholder="Assistant name"
              />
              <input
                value={assistantPhone}
                onChange={(e) => setAssistantPhone(e.target.value)}
                className="field"
                placeholder="+234..."
                inputMode="tel"
              />
              <input
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                className="field"
                placeholder="Relationship"
              />
              <button
                type="button"
                disabled={busyId === student.id}
                onClick={() => void onCreatePass(student)}
                className="tap w-full rounded-2xl bg-[#3B0764] font-semibold text-white disabled:opacity-60"
              >
                {busyId === student.id ? "Creating pass…" : "Generate single-day QR pass"}
              </button>
              {pass ? (
                <div className="rounded-2xl bg-[#F8F5FF] p-4 text-center">
                  <div className="flex justify-center">
                    <QRCodeSVG
                      value={pickupPassQrValue(student.id, pass.token)}
                      size={168}
                      level="M"
                      includeMargin
                    />
                  </div>
                  <p className="mt-3 text-sm font-semibold">
                    {pass.name} · {pass.relationship}
                  </p>
                  <p className="mt-1 text-3xl font-extrabold tracking-[0.3em] text-[#3B0764]">
                    {pass.pin}
                  </p>
                  <p className="mt-1 text-xs text-muted">Valid today only · screenshot or share</p>
                  <button
                    type="button"
                    onClick={() =>
                      showWhatsApp({
                        toName: pass.name,
                        toPhone: pass.phone,
                        title: "Pickup Assistant Pass",
                        message: pickupPassMessage(student, pass),
                      })
                    }
                    className="tap mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0D9488] font-semibold text-white"
                  >
                    <Share2 className="h-4 w-4" />
                    Share via WhatsApp
                  </button>
                </div>
              ) : null}
            </section>

            <section
              className={`rounded-[1.5rem] p-4 ${
                student.fee_balance > 0 ? "bg-rose-50" : "bg-teal-50"
              }`}
            >
              <h3 className="mb-2 flex items-center gap-2 font-bold">
                <Wallet className="h-4 w-4" />
                School Fee Balance
              </h3>
              <p className="text-sm">Term fee {formatNaira(student.term_fee)}</p>
              <p className="text-sm">Paid {formatNaira(paid)}</p>
              <p className="text-lg font-extrabold">
                Balance {formatNaira(student.fee_balance)}
              </p>
              <button
                type="button"
                disabled={student.fee_balance <= 0 || payingId === student.id}
                onClick={() => void onPay(student)}
                className="tap mt-3 w-full rounded-2xl bg-[#0D9488] font-semibold text-white disabled:opacity-50"
              >
                {payingId === student.id
                  ? "Recording payment…"
                  : student.fee_balance <= 0
                    ? "Fees Cleared"
                    : "Pay School Fees Online"}
              </button>
            </section>
            </div>
          </article>
        );
      })}
    </div>
  );
}

async function buildTimeline(student: Student): Promise<TimelineItem[]> {
  const [scans, cares] = await Promise.all([
    listStudentScanLogs(student.id),
    listStudentCareLogs(student.id),
  ]);
  const scanItems = scans.map((log: ScanLog) => ({
    id: `scan-${log.id}`,
    at: log.created_at,
    title: SCAN_ACTION_LABELS[log.action],
    detail:
      log.action === "afternoon_pickup"
        ? `Picked up by ${log.picked_up_by || "authorized person"}`
        : log.picked_up_by || "School",
    tone: "teal" as const,
  }));
  const careItems = cares.map((log: CareLog) => ({
    id: `care-${log.id}`,
    at: log.created_at,
    title: careTimelineTitle(log),
    detail: log.action,
    tone: log.urgent ? ("coral" as const) : ("amber" as const),
  }));
  return [...scanItems, ...careItems].sort((a, b) => a.at.localeCompare(b.at));
}
