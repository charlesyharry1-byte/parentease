"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SplashScreen } from "./SplashScreen";

const SPLASH_MS = 1200;
const INITIAL_ROUTE_SPLASHES = 2;

export function SplashGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [visible, setVisible] = useState(true);
  const splashCount = useRef(0);
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    const shouldSplash =
      splashCount.current === 0 ||
      (splashCount.current < INITIAL_ROUTE_SPLASHES && lastPath.current !== pathname);

    lastPath.current = pathname;

    if (!shouldSplash) {
      const hide = window.setTimeout(() => setVisible(false), 0);
      return () => window.clearTimeout(hide);
    }

    splashCount.current += 1;
    const show = window.setTimeout(() => setVisible(true), 0);
    const hide = window.setTimeout(() => setVisible(false), SPLASH_MS);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [pathname]);

  return (
    <>
      {children}
      {visible ? <SplashScreen /> : null}
    </>
  );
}
