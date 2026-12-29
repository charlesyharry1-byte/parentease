"use client";

import { Download, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const INSTALL_DISMISS_KEY = "parentease-install-dismissed";
const IOS_DISMISS_KEY = "parentease-ios-install-dismissed";

function isStandaloneDisplay() {
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean(nav.standalone)
  );
}

function isIosSafari() {
  const ua = window.navigator.userAgent;
  const iOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === "MacIntel" &&
      window.navigator.maxTouchPoints > 1);
  const webkit = /WebKit/i.test(ua);
  const otherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  return iOS && webkit && !otherIosBrowser;
}

export function PwaInstaller() {
  const pathname = usePathname();
  const [installEvent, setInstallEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showInstall, setShowInstall] = useState(false);
  const [showIosTip, setShowIosTip] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator && window.isSecureContext) {
      const register = () => {
        void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
      };

      if (document.readyState === "complete") {
        register();
      } else {
        window.addEventListener("load", register, { once: true });
      }
    }

    if (isStandaloneDisplay()) return;

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      if (window.localStorage.getItem(INSTALL_DISMISS_KEY) === "1") return;
      setInstallEvent(event as BeforeInstallPromptEvent);
      setShowInstall(true);
      setShowIosTip(false);
    };

    const onInstalled = () => {
      setShowInstall(false);
      setShowIosTip(false);
      setInstallEvent(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    const iosTipTimer = window.setTimeout(() => {
      if (
        isIosSafari() &&
        window.localStorage.getItem(IOS_DISMISS_KEY) !== "1"
      ) {
        setShowIosTip(true);
      }
    }, 0);

    return () => {
      window.clearTimeout(iosTipTimer);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function handleInstall() {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice;
    setShowInstall(false);
    setInstallEvent(null);
  }

  function dismissInstall() {
    window.localStorage.setItem(INSTALL_DISMISS_KEY, "1");
    setShowInstall(false);
  }

  function dismissIosTip() {
    window.localStorage.setItem(IOS_DISMISS_KEY, "1");
    setShowIosTip(false);
  }

  const aboveNav = pathname !== "/";
  const bottomClass = aboveNav
    ? "bottom-[calc(5.25rem+env(safe-area-inset-bottom))] lg:bottom-6"
    : "bottom-[calc(1rem+env(safe-area-inset-bottom))]";

  if (showInstall) {
    return (
      <div
        className={`no-print pointer-events-none fixed inset-x-0 z-[60] px-4 ${bottomClass}`}
      >
        <div className="pointer-events-auto mx-auto flex w-full max-w-md items-center gap-3 rounded-2xl bg-gradient-to-r from-[#2E1065] to-[#4C1D95] px-3 py-3 text-white shadow-[0_12px_32px_rgb(46_16_101_/_0.28)]">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Install ParentEase App</p>
            <p className="text-[11px] leading-4 text-white/75">
              Add it to your home screen for faster school pickup and care.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleInstall()}
            className="tap inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0D9488] px-3 text-xs font-semibold text-white"
          >
            <Download className="h-4 w-4" />
            Install
          </button>
          <button
            type="button"
            onClick={dismissInstall}
            aria-label="Dismiss install banner"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  if (showIosTip) {
    return (
      <div
        className={`no-print pointer-events-none fixed inset-x-0 z-[60] px-4 ${bottomClass}`}
      >
        <div className="pointer-events-auto mx-auto flex w-full max-w-md items-center gap-2 rounded-2xl border border-[#3B0764]/10 bg-white/95 px-3 py-2 text-[#3B0764] shadow-md backdrop-blur">
          <p className="min-w-0 flex-1 text-[11px] font-semibold leading-4">
            Tap Share (⎋) → &apos;Add to Home Screen&apos; to install ParentEase
            on your iPhone.
          </p>
          <button
            type="button"
            onClick={dismissIosTip}
            aria-label="Dismiss iPhone install tip"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F8F5FF] text-[#3B0764]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  return null;
}
