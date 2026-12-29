import Link from "next/link";
import {
  ArrowRight,
  GraduationCap,
  LayoutDashboard,
  ScanLine,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { SCHOOL_NAME } from "@/lib/constants";

const ROLES = [
  {
    href: "/admin",
    title: "Proprietor & Admin",
    copy: "Enrol students, print QR badges, watch live activity, and send fee reminders.",
    icon: LayoutDashboard,
    tone: "bg-[#4C1D95] text-white",
    chip: "School office",
  },
  {
    href: "/scanner",
    title: "Gate Guard & Bus Minder",
    copy: "Scan a badge or pick a student, then tap check-in, bus boarding, or pickup release.",
    icon: ScanLine,
    tone: "bg-[#0D9488] text-white",
    chip: "Gate & bus",
  },
  {
    href: "/teacher",
    title: "Crèche Caregiver",
    copy: "One-tap feeding, nap, hygiene, and sick-bay logs with end-of-day WhatsApp digests.",
    icon: GraduationCap,
    tone: "bg-[#F97316] text-white",
    chip: "Daily care",
  },
  {
    href: "/parent",
    title: "Parent Portal",
    copy: "No app install. Look up today with a WhatsApp number, generate a pickup OTP, and view fees.",
    icon: Users,
    tone: "bg-indigo-600 text-white",
    chip: "Family access",
  },
] as const;

export default function HomePage() {
  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#2E1065] via-[#4C1D95] to-[#3B0764] px-5 py-9 text-center shadow-md sm:px-8 sm:py-12">
        <div className="flex justify-center">
          <Logo framed="showcase" className="h-16 w-auto sm:h-20" preload />
        </div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.22em] text-[#FDBA74]">
          School Safety & Care
        </p>
        <h1 className="mt-3 text-3xl font-extrabold leading-tight text-white sm:text-4xl">
          Welcome to ParentEase
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-white/80 sm:text-base">
          Calm mornings. Safe pickups. Informed parents. Choose a role to open
          the live school dashboard for {SCHOOL_NAME}.
        </p>
        <div className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-sm text-teal-100">
          <ShieldCheck className="h-4 w-4" />
          {SCHOOL_NAME}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between gap-3 px-1">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#4C1D95]">
              Role selector
            </p>
            <h2 className="mt-1 text-xl font-extrabold text-ink">
              Where would you like to go?
            </h2>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {ROLES.map((role) => {
            const Icon = role.icon;
            return (
              <Link
                key={role.href}
                href={role.href}
                className="group rounded-2xl border border-white/70 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl ${role.tone}`}
                  >
                    <Icon className="h-6 w-6" />
                  </span>
                  <span className="rounded-full bg-[#F5F3FF] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#4C1D95]">
                    {role.chip}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-bold text-ink">{role.title}</h3>
                <p className="mt-1 text-sm leading-6 text-muted">{role.copy}</p>
                <p className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[#4C1D95]">
                  Open {role.title}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </p>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
