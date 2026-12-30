"use client";

import { useEffect, useState } from "react";
import { BellRing, Smartphone } from "lucide-react";
import {
  PUSH_ENABLED_KEY,
  type AlertChannelPreference,
} from "@/lib/parent-notifications";
import { tapHaptic } from "@/lib/session";
import { useParentPortal } from "@/lib/parent-portal-context";
import { listParentNotifications, saveParentAlertPreference } from "@/lib/store";
import { useData } from "@/lib/data-context";

export function ParentAlertPreferences() {
  const { notify } = useData();
  const { selected } = useParentPortal();
  const [preference, setPreference] = useState<AlertChannelPreference>(
    selected?.alert_channel_preference || "in_app_and_sms",
  );
  const [pushEnabled, setPushEnabled] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPushEnabled(
        window.localStorage.getItem(PUSH_ENABLED_KEY) === "1" &&
          "Notification" in window &&
          Notification.permission === "granted",
      );
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void listParentNotifications()
      .then((payload) => {
        if (cancelled) return;
        const match = payload.children.find((child) => child.id === selected?.id);
        setPreference(
          match?.alert_channel_preference ||
            payload.alert_channel_preference ||
            "in_app_and_sms",
        );
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [selected?.id]);

  async function enablePush() {
    tapHaptic();
    if (!("Notification" in window)) {
      notify("This phone cannot show lock-screen alerts.", "error");
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        notify("Allow notifications to get free lock-screen ParentEase alerts.", "info");
        return;
      }
      window.localStorage.setItem(PUSH_ENABLED_KEY, "1");
      setPushEnabled(true);
      const registration = await navigator.serviceWorker?.ready;
      if (registration) {
        await registration.showNotification("ParentEase alerts enabled", {
          body: "You will get free lock-screen updates for bus, gate, pickup, and care.",
          icon: "/icons/icon-192x192.png",
          data: { url: "/parent" },
        });
      }
      notify("Free lock-screen push alerts are on.", "success");
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not enable lock-screen alerts.",
        "error",
      );
    }
  }

  async function savePreference(next: AlertChannelPreference) {
    tapHaptic();
    setBusy(true);
    try {
      const result = await saveParentAlertPreference(next);
      setPreference(result.alert_channel_preference);
      notify(
        next === "in_app_only"
          ? "Eco Mode is on. Gate and bus scans will stay in-app and push only."
          : "SMS backup is on for gate and bus scans.",
        "success",
      );
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not save alert preferences.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-[1.5rem] bg-white p-4 shadow-sm">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
        Notification Preferences
      </p>
      <h2 className="mt-1 text-lg font-extrabold text-[#3B0764]">
        Free in-app and lock-screen alerts
      </h2>
      <p className="mt-1 text-sm text-muted">
        ParentEase can deliver bus, gate, pickup, and care updates inside the installed
        app at zero messaging cost.
      </p>

      <button
        type="button"
        onClick={() => void enablePush()}
        className="tap mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0D9488] font-semibold text-white"
      >
        <BellRing className="h-4 w-4" />
        {pushEnabled
          ? "Lock-Screen Push Alerts Enabled"
          : "Enable Free Lock-Screen Push Alerts"}
      </button>

      <div className="mt-4 grid gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void savePreference("in_app_only")}
          className={`tap flex items-start gap-3 rounded-2xl px-4 py-3 text-left ${
            preference === "in_app_only"
              ? "bg-[#3B0764] text-white"
              : "bg-[#F8F5FF] text-[#3B0764]"
          }`}
        >
          <Smartphone className="mt-0.5 h-5 w-5 shrink-0" />
          <span>
            <span className="block text-sm font-bold">In-App & Push Only (Eco Mode)</span>
            <span
              className={`mt-0.5 block text-xs ${
                preference === "in_app_only" ? "text-white/75" : "text-muted"
              }`}
            >
              Skip paid SMS. Updates arrive in this notification center and as lock-screen
              push alerts.
            </span>
          </span>
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void savePreference("in_app_and_sms")}
          className={`tap flex items-start gap-3 rounded-2xl px-4 py-3 text-left ${
            preference === "in_app_and_sms"
              ? "bg-[#3B0764] text-white"
              : "bg-[#F8F5FF] text-[#3B0764]"
          }`}
        >
          <BellRing className="mt-0.5 h-5 w-5 shrink-0" />
          <span>
            <span className="block text-sm font-bold">
              Also Send SMS Backup for Gate/Bus Scans
            </span>
            <span
              className={`mt-0.5 block text-xs ${
                preference === "in_app_and_sms" ? "text-white/75" : "text-muted"
              }`}
            >
              Keep in-app alerts and also send a paid SMS backup when a child is scanned
              at the gate or bus.
            </span>
          </span>
        </button>
      </div>
    </section>
  );
}
