"use client";

import { useEffect, useMemo } from "react";
import { Bus, Phone } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { LoadingState } from "@/components/LoadingState";
import { CUSTODY } from "@/lib/constants";
import {
  isAtEntrance,
  isInClass,
  isOnSchoolBus,
  isPickedUp,
} from "@/lib/custody";
import { useAuth } from "@/lib/auth-context";
import { useData } from "@/lib/data-context";
import { studentsForDriverRoute } from "@/lib/driver-route";
import { tapHaptic } from "@/lib/session";
import type { Student } from "@/lib/types";

function liveCustodyLabel(student: Student): "At Home" | "On Bus" | "At School" {
  const status = student.custody_status || CUSTODY.home;
  if (isOnSchoolBus(status)) return "On Bus";
  if (isAtEntrance(status) || isInClass(status)) return "At School";
  if (isPickedUp(status) || status === CUSTODY.home || status === CUSTODY.droppedHome) {
    return "At Home";
  }
  return "At Home";
}

function callHref(phone: string) {
  const digits = phone.replace(/[^\d+]/g, "");
  return `tel:${digits || phone}`;
}

export default function DriverManifestPage() {
  const { session } = useAuth();
  const { ready, students, refresh } = useData();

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

  if (!ready) return <LoadingState label="Loading route manifest…" />;

  return (
    <div className="space-y-4">
      <section className="rounded-[1.5rem] bg-gradient-to-br from-[#3B0764] to-[#0D9488] p-4 text-white shadow-md lg:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">
          Route Manifest
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">Students & parent contacts</h1>
        <p className="mt-1 text-sm text-white/80">
          {session?.bus_route || "All school buses"} · {routeStudents.length} assigned
          children
        </p>
      </section>

      {routeStudents.length === 0 ? (
        <EmptyState
          icon={Bus}
          title="No bus students yet"
          copy="Ask admin to assign a bus route when enrolling a child."
        />
      ) : (
        <div className="grid gap-3">
          {routeStudents.map((student) => {
            const live = liveCustodyLabel(student);
            return (
              <article key={student.id} className="rounded-[1.4rem] bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-lg font-extrabold">{student.full_name}</p>
                    <p className="text-sm text-muted">
                      {student.section} · {student.bus_route}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white ${
                      live === "On Bus"
                        ? "bg-[#F97316]"
                        : live === "At School"
                          ? "bg-[#0D9488]"
                          : "bg-[#3B0764]"
                    }`}
                  >
                    {live}
                  </span>
                </div>
                <p className="mt-3 rounded-2xl bg-[#F8F5FF] px-3 py-2 text-sm text-ink">
                  Bus stop: {student.bus_route || "Route stop not set"} · Parent{" "}
                  {student.parent_name}
                </p>
                <p className="mt-2 text-xs font-semibold text-muted">
                  Live custody: {student.custody_status}
                </p>
                <a
                  href={callHref(student.parent_whatsapp)}
                  onClick={() => tapHaptic()}
                  className="tap mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0D9488] text-sm font-bold text-white"
                >
                  <Phone className="h-4 w-4" />
                  Call Parent
                </a>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
