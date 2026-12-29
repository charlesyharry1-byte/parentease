"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bus,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  ShieldCheck,
  Users,
} from "lucide-react";
import { ParentEaseLogo } from "@/components/ParentEaseLogo";
import { DEMO_STAFF, PARENT_OTP_KEY, ROLE_HOME } from "@/lib/constants";
import { useAuth } from "@/lib/auth-context";
import { useData } from "@/lib/data-context";
import { schoolDisplayLine } from "@/lib/school-profile";
import { generateOtp } from "@/lib/format";
import { tapHaptic } from "@/lib/session";
import { findStudentsByWhatsApp, loginParent, loginStaff } from "@/lib/store";
import type { AppRole } from "@/lib/types";
import { parentLoginOtpMessage } from "@/lib/whatsapp";

const ROLES: {
  id: AppRole;
  title: string;
  copy: string;
  icon: typeof Bus;
}[] = [
  {
    id: "admin",
    title: "School Admin / Proprietor",
    copy: "Email or phone + PIN",
    icon: LayoutDashboard,
  },
  {
    id: "gate",
    title: "Gate Security",
    copy: "Walk-in check-in and pickup release",
    icon: ShieldCheck,
  },
  {
    id: "driver",
    title: "School Bus Driver",
    copy: "Morning and afternoon custody scans",
    icon: Bus,
  },
  {
    id: "teacher",
    title: "Class Teacher",
    copy: "Class logs and daily digests",
    icon: GraduationCap,
  },
  {
    id: "parent",
    title: "Parent Portal",
    copy: "WhatsApp number + one-time code",
    icon: Users,
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const { notify, showWhatsApp, students, schoolProfile } = useData();
  const [role, setRole] = useState<AppRole>("admin");
  const [identifier, setIdentifier] = useState("");
  const [pin, setPin] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const parentShortcutPhone = useMemo(
    () => students[0]?.parent_whatsapp || "",
    [students],
  );

  function fillRoleShortcut(nextRole: AppRole) {
    tapHaptic();
    setRole(nextRole);
    setOtp("");
    setOtpSent(false);
    if (nextRole === "parent") {
      setIdentifier(parentShortcutPhone);
      setPin("");
      return;
    }
    const staff = DEMO_STAFF.find((item) => item.role === nextRole);
    setIdentifier(staff?.email || "");
    setPin(staff?.pin || "");
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    tapHaptic();
    setBusy(true);
    try {
      if (role === "parent") {
        if (!otpSent) {
          const matches = await findStudentsByWhatsApp(identifier);
          if (matches.length === 0) {
            throw new Error("No student is linked to that WhatsApp number.");
          }
          const code = generateOtp();
          window.sessionStorage.setItem(
            PARENT_OTP_KEY,
            JSON.stringify({ phone: identifier, code }),
          );
          setOtpSent(true);
          showWhatsApp({
            toName: matches[0].parent_name,
            toPhone: matches[0].parent_whatsapp,
            title: "Parent Login Code",
            message: parentLoginOtpMessage(code),
          });
          notify("Enter the 4-digit code from the WhatsApp preview.", "info");
          return;
        }
        const saved = window.sessionStorage.getItem(PARENT_OTP_KEY);
        const parsed = saved
          ? (JSON.parse(saved) as { phone: string; code: string })
          : null;
        if (!parsed || parsed.code !== otp.trim()) {
          throw new Error("That login code is not correct.");
        }
        const session = await loginParent(identifier);
        login(session);
        router.replace(ROLE_HOME.parent);
        return;
      }

      const session = await loginStaff(identifier, pin);
      if (session.role !== role) {
        throw new Error("That account belongs to a different staff role.");
      }
      login(session);
      router.replace(ROLE_HOME[session.role]);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not sign in.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
      <section className="overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-[#2E1065] via-[#4C1D95] to-[#0F766E] px-5 py-7 text-center shadow-md lg:sticky lg:top-28 lg:px-8 lg:py-12 lg:text-left">
        <div className="flex justify-center lg:justify-start">
          <ParentEaseLogo variant="light" className="h-12 text-xl lg:h-14 lg:text-2xl" />
        </div>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#FDBA74]">
          Secure school login
        </p>
        <h1 className="mt-2 text-2xl font-extrabold text-white lg:text-4xl">ParentEase</h1>
        <p className="mt-2 text-sm leading-6 text-white/80 lg:max-w-md lg:text-base">
          Sign in to the live custody, care, and pickup desk for {schoolDisplayLine(schoolProfile)}.
        </p>
        <p className="mt-6 hidden text-sm font-semibold tracking-[0.16em] text-white/70 uppercase lg:block">
          Safe Custody. Peace of Mind.
        </p>
      </section>

      <div className="space-y-4">
      <section className="space-y-2">
        <p className="px-1 text-xs font-semibold uppercase tracking-[0.16em] text-[#3B0764]">
          1-Tap Login
        </p>
        <div className="flex flex-wrap gap-2">
          {DEMO_STAFF.map((item) => (
            <button
              key={item.role}
              type="button"
              onClick={() => fillRoleShortcut(item.role)}
              className="tap rounded-full bg-white px-3 text-xs font-semibold text-[#3B0764] shadow-sm ring-1 ring-[#3B0764]/10"
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => fillRoleShortcut("parent")}
            className="tap rounded-full bg-[#F97316] px-3 text-xs font-semibold text-white shadow-sm"
          >
            Parent
          </button>
        </div>
      </section>

      <section className="grid gap-2 lg:grid-cols-2">
        {ROLES.map((item) => {
          const Icon = item.icon;
          const active = role === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                tapHaptic();
                setRole(item.id);
                setOtpSent(false);
                setOtp("");
              }}
              className={`tap flex items-center gap-3 rounded-2xl px-4 text-left shadow-sm ${
                active
                  ? "bg-[#3B0764] text-white"
                  : "bg-white text-ink ring-1 ring-white"
              }`}
            >
              <span
                className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${
                  active ? "bg-white/15" : "bg-[#F5F3FF] text-[#3B0764]"
                }`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <span>
                <span className="block text-sm font-bold">{item.title}</span>
                <span className={`block text-xs ${active ? "text-white/75" : "text-muted"}`}>
                  {item.copy}
                </span>
              </span>
            </button>
          );
        })}
      </section>

      <form onSubmit={onSubmit} className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm lg:p-6">
        {role === "parent" ? (
          <>
            <label className="block space-y-1">
              <span className="text-sm font-semibold">Parent WhatsApp Number</span>
              <input
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="field"
                placeholder="+2348012345678"
                inputMode="tel"
              />
            </label>
            {otpSent ? (
              <label className="block space-y-1">
                <span className="text-sm font-semibold">4-Digit Login Code</span>
                <input
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  className="field text-center text-2xl tracking-[0.4em]"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="••••"
                />
              </label>
            ) : null}
          </>
        ) : (
          <>
            <label className="block space-y-1">
              <span className="text-sm font-semibold">Email or Phone</span>
              <input
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="field"
                placeholder="admin@parentease.ng"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-sm font-semibold">4-Digit PIN</span>
              <input
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                className="field text-center text-2xl tracking-[0.4em]"
                inputMode="numeric"
                maxLength={4}
                placeholder="••••"
              />
            </label>
          </>
        )}
        <button
          type="submit"
          disabled={busy}
          className="tap flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0D9488] text-base font-bold text-white shadow-sm disabled:opacity-60"
        >
          <KeyRound className="h-5 w-5" />
          {busy
            ? "Signing in…"
            : role === "parent" && !otpSent
              ? "Send Login Code"
              : "Sign In"}
        </button>
      </form>
      </div>
    </div>
  );
}
