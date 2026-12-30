"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Bell, CheckCheck, X } from "lucide-react";
import { ParentAcknowledgeButton } from "@/components/parent/ParentAcknowledgeButton";
import { formatDateTime, formatTime } from "@/lib/format";
import {
  LAST_SEEN_ALERT_KEY,
  PUSH_ENABLED_KEY,
  isUnreadNotification,
  newestTimestamp,
  type ParentNotification,
  type ParentNotificationTone,
} from "@/lib/parent-notifications";
import { tapHaptic } from "@/lib/session";
import { listParentNotifications } from "@/lib/store";

type ParentNotificationValue = {
  notifications: ParentNotification[];
  unreadCount: number;
  drawerOpen: boolean;
  liveAlert: ParentNotification | null;
  setDrawerOpen: (open: boolean) => void;
  markAllRead: () => void;
  dismissLiveAlert: () => void;
  refreshNotifications: () => Promise<void>;
};

const ParentNotificationContext = createContext<ParentNotificationValue | null>(
  null,
);

const TONE_CLASS: Record<ParentNotificationTone, string> = {
  bus: "bg-orange-50 text-orange-900",
  gate: "bg-teal-50 text-teal-900",
  pickup: "bg-[#F5F3FF] text-[#3B0764]",
  sweep: "bg-amber-50 text-amber-950",
  meal: "bg-emerald-50 text-emerald-900",
  nap: "bg-indigo-50 text-indigo-900",
  health: "bg-rose-50 text-rose-900",
  digest: "bg-violet-50 text-violet-900",
  care: "bg-slate-50 text-slate-800",
};

function readLastSeen(): string | null {
  try {
    return window.localStorage.getItem(LAST_SEEN_ALERT_KEY);
  } catch {
    return null;
  }
}

function writeLastSeen(value: string) {
  try {
    window.localStorage.setItem(LAST_SEEN_ALERT_KEY, value);
  } catch {
    // Unread state still works for this session without storage.
  }
}

async function showLockScreenAlert(notification: ParentNotification) {
  if (typeof window === "undefined") return;
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  if (window.localStorage.getItem(PUSH_ENABLED_KEY) !== "1") return;
  try {
    const registration = await navigator.serviceWorker?.ready;
    if (registration) {
      await registration.showNotification("ParentEase", {
        body: notification.banner,
        icon: "/icons/icon-192x192.png",
        badge: "/icons/icon-192x192.png",
        tag: notification.id,
        data: { url: "/parent" },
      });
      return;
    }
  } catch {
    // Fall through to the page Notification API.
  }
  try {
    new Notification("ParentEase", {
      body: notification.banner,
      icon: "/icons/icon-192x192.png",
      tag: notification.id,
    });
  } catch {
    // Some browsers block page notifications even after permission is granted.
  }
}

export function ParentNotificationProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<ParentNotification[]>([]);
  const [lastSeen, setLastSeen] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [liveAlert, setLiveAlert] = useState<ParentNotification | null>(null);
  const knownIds = useRef<Set<string>>(new Set());
  const primed = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const payload = await listParentNotifications();
      const next = payload.notifications;
      setNotifications(next);
      if (!primed.current) {
        next.forEach((item) => knownIds.current.add(item.id));
        primed.current = true;
        return;
      }
      const fresh = next.filter((item) => !knownIds.current.has(item.id));
      fresh.forEach((item) => knownIds.current.add(item.id));
      const newest = fresh[0];
      if (!newest) return;
      if (document.visibilityState === "visible") {
        setLiveAlert(newest);
      } else {
        void showLockScreenAlert(newest);
      }
    } catch {
      // Keep the last successful notification list if a poll fails.
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setLastSeen(readLastSeen());
      void refresh();
    }, 0);
    const poll = window.setInterval(() => {
      void refresh();
    }, 10_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  useEffect(() => {
    if (!liveAlert) return;
    const timer = window.setTimeout(() => setLiveAlert(null), 6500);
    return () => window.clearTimeout(timer);
  }, [liveAlert]);

  const unreadCount = useMemo(
    () =>
      notifications.filter((item) => isUnreadNotification(item.created_at, lastSeen))
        .length,
    [notifications, lastSeen],
  );

  const markAllRead = useCallback(() => {
    const stamp = newestTimestamp(notifications) || new Date().toISOString();
    writeLastSeen(stamp);
    setLastSeen(stamp);
    setLiveAlert(null);
  }, [notifications]);

  const value = useMemo<ParentNotificationValue>(
    () => ({
      notifications,
      unreadCount,
      drawerOpen,
      liveAlert,
      setDrawerOpen,
      markAllRead,
      dismissLiveAlert: () => setLiveAlert(null),
      refreshNotifications: refresh,
    }),
    [notifications, unreadCount, drawerOpen, liveAlert, markAllRead, refresh],
  );

  return (
    <ParentNotificationContext.Provider value={value}>
      {children}
      <ParentLiveAlertBanner />
      <ParentNotificationDrawer />
    </ParentNotificationContext.Provider>
  );
}

export function useParentNotifications() {
  const ctx = useContext(ParentNotificationContext);
  if (!ctx) {
    throw new Error("useParentNotifications must be used within ParentNotificationProvider");
  }
  return ctx;
}

export function ParentNotificationBell({
  tone = "light",
}: {
  tone?: "light" | "dark";
}) {
  const ctx = useContext(ParentNotificationContext);
  if (!ctx) return null;
  const { unreadCount, drawerOpen, setDrawerOpen } = ctx;
  const light = tone === "light";

  return (
    <button
      type="button"
      aria-label={
        unreadCount > 0
          ? `${unreadCount} unread school updates`
          : "Open school updates"
      }
      aria-expanded={drawerOpen}
      onClick={() => {
        tapHaptic();
        setDrawerOpen(!drawerOpen);
      }}
      className={`relative inline-flex h-11 w-11 items-center justify-center rounded-full ${
        light ? "bg-white/15 text-white" : "bg-[#F5F3FF] text-[#3B0764]"
      }`}
    >
      <Bell className="h-5 w-5" />
      {unreadCount > 0 ? (
        <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-5 text-white">
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      ) : null}
    </button>
  );
}

function ParentLiveAlertBanner() {
  const { liveAlert, dismissLiveAlert, setDrawerOpen } = useParentNotifications();
  if (!liveAlert) return null;

  return (
    <div
      className="no-print pointer-events-none fixed inset-x-0 top-0 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]"
      style={{ zIndex: 80 }}
    >
      <div className="parent-alert-banner pointer-events-auto mx-auto flex w-full max-w-xl items-start gap-3 rounded-2xl bg-gradient-to-r from-[#2E1065] to-[#0F766E] px-4 py-3 text-left text-white shadow-[0_16px_40px_rgb(46_16_101_/_0.28)]">
        <button
          type="button"
          onClick={() => {
            dismissLiveAlert();
            setDrawerOpen(true);
          }}
          className="flex min-w-0 flex-1 items-start gap-3 text-left"
        >
          <span className="text-xl leading-none">{liveAlert.icon}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-white/75">
              Live school update
            </span>
            <span className="mt-0.5 block text-sm font-semibold leading-5">
              {liveAlert.banner}
            </span>
          </span>
        </button>
        <button
          type="button"
          aria-label="Dismiss live alert"
          onClick={dismissLiveAlert}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function ParentNotificationDrawer() {
  const {
    drawerOpen,
    notifications,
    unreadCount,
    setDrawerOpen,
    markAllRead,
    refreshNotifications,
  } = useParentNotifications();
  if (!drawerOpen) return null;

  return (
    <div className="no-print fixed inset-0" style={{ zIndex: 75 }}>
      <button
        type="button"
        aria-label="Close notifications"
        className="absolute inset-0 bg-[#2E1065]/35"
        onClick={() => setDrawerOpen(false)}
      />
      <section
        className="parent-alert-drawer absolute inset-x-0 mx-auto w-full max-w-xl overflow-hidden rounded-b-[1.75rem] bg-white shadow-[0_24px_60px_rgb(46_16_101_/_0.22)]"
        style={{
          top: "calc(env(safe-area-inset-top) + 7.85rem)",
          maxHeight: "min(82dvh, calc(100dvh - 8.5rem))",
        }}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#3B0764]/10 px-4 py-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
              In-app notification center
            </p>
            <h2 className="text-lg font-extrabold text-[#3B0764]">School updates</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                tapHaptic();
                markAllRead();
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F3FF] px-3 py-2 text-xs font-semibold text-[#3B0764]"
            >
              <CheckCheck className="h-4 w-4" />
              Mark All as Read
            </button>
            <button
              type="button"
              aria-label="Close notification drawer"
              onClick={() => setDrawerOpen(false)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#F8F5FF] text-[#3B0764]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div
          className="space-y-2 overflow-y-auto px-4 py-3"
          style={{ maxHeight: "min(68dvh, calc(100dvh - 12rem))" }}
        >
          {notifications.length === 0 ? (
            <p className="rounded-2xl bg-teal-50 px-3 py-3 text-sm text-teal-900">
              No bus, gate, pickup, or care updates yet.
            </p>
          ) : (
            notifications.map((item) => (
              <article
                key={item.id}
                className={`rounded-2xl px-3 py-3 ${TONE_CLASS[item.tone]}`}
              >
                <div className="flex items-start gap-3">
                  <span className="text-xl leading-none">{item.icon}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold">{item.title}</p>
                      <span className="shrink-0 text-xs opacity-75">
                        {formatTime(item.created_at)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm">{item.detail}</p>
                    <p className="mt-1 text-xs opacity-80">
                      {item.student_name} · {item.staff_name} ·{" "}
                      {formatDateTime(item.created_at)}
                    </p>
                    <ParentAcknowledgeButton
                      source={item.source}
                      logId={item.log_id}
                      acknowledged={item.parent_acknowledged}
                      acknowledgedAt={item.acknowledged_at}
                      onAcknowledged={() => {
                        void refreshNotifications();
                      }}
                    />
                  </div>
                </div>
              </article>
            ))
          )}
          {unreadCount > 0 ? (
            <p className="px-1 pb-2 text-center text-xs text-muted">
              {unreadCount} unread update{unreadCount === 1 ? "" : "s"}
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
