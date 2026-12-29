"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  estimateSpeedKmh,
  GPS_PUSH_INTERVAL_MS,
  metersPerSecondToKmh,
  nextAbujaFix,
  type GpsFix,
} from "./bus-gps";
import { startBusTrip, stopBusTrip, updateBusTripLocation } from "./store";

type Options = {
  routeName: string;
  driverName: string;
  onBoardCount: number;
  notify: (message: string, tone?: "success" | "error" | "info") => void;
};

export function useDriverGps({
  routeName,
  driverName,
  onBoardCount,
  notify,
}: Options) {
  const [tracking, setTracking] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [endedBanner, setEndedBanner] = useState(false);
  const [fix, setFix] = useState<GpsFix | null>(null);

  const watchId = useRef<number | null>(null);
  const wakeLock = useRef<WakeLockSentinel | null>(null);
  const pushTimer = useRef<number | null>(null);
  const simTimer = useRef<number | null>(null);
  const latestFix = useRef<GpsFix | null>(null);
  const lastFixAt = useRef<number>(0);
  const simStep = useRef(0);
  const trackingRef = useRef(false);
  const simulatingRef = useRef(false);
  const routeRef = useRef(routeName);
  const driverRef = useRef(driverName);
  const onBoardRef = useRef(onBoardCount);

  useEffect(() => {
    routeRef.current = routeName;
    driverRef.current = driverName;
    onBoardRef.current = onBoardCount;
  }, [routeName, driverName, onBoardCount]);

  const releaseWakeLock = useCallback(async () => {
    try {
      await wakeLock.current?.release();
    } catch {
      // The browser may already have released the lock.
    }
    wakeLock.current = null;
  }, []);

  const requestWakeLock = useCallback(async () => {
    try {
      wakeLock.current = (await navigator.wakeLock?.request("screen")) ?? null;
    } catch {
      wakeLock.current = null;
    }
  }, []);

  const clearWatchers = useCallback(() => {
    if (watchId.current != null) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }
    if (pushTimer.current != null) {
      window.clearInterval(pushTimer.current);
      pushTimer.current = null;
    }
    if (simTimer.current != null) {
      window.clearInterval(simTimer.current);
      simTimer.current = null;
    }
  }, []);

  const pushLatest = useCallback(async () => {
    const current = latestFix.current;
    if (!current || !trackingRef.current) return;
    try {
      await updateBusTripLocation({
        route_name: routeRef.current,
        driver_name: driverRef.current,
        latitude: current.latitude,
        longitude: current.longitude,
        speed_kmh: current.speed_kmh,
      });
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not publish the live bus location.",
        "error",
      );
    }
  }, [notify]);

  const applyFix = useCallback(
    (next: GpsFix) => {
      const isFirstFix = latestFix.current == null;
      latestFix.current = next;
      lastFixAt.current = Date.now();
      setFix(next);
      if (isFirstFix) void pushLatest();
    },
    [pushLatest],
  );

  const stopTracking = useCallback(
    async (showBanner: boolean) => {
      const wasTracking = trackingRef.current;
      trackingRef.current = false;
      simulatingRef.current = false;
      setTracking(false);
      setSimulating(false);
      clearWatchers();
      await releaseWakeLock();
      latestFix.current = null;
      setFix(null);
      if (!wasTracking && !showBanner) return;
      try {
        await stopBusTrip(routeRef.current);
      } catch (err) {
        notify(
          err instanceof Error ? err.message : "Could not end live GPS tracking.",
          "error",
        );
      }
      if (showBanner) setEndedBanner(true);
    },
    [clearWatchers, notify, releaseWakeLock],
  );

  const startSimulationClock = useCallback(() => {
    if (simTimer.current != null) window.clearInterval(simTimer.current);
    const tick = () => {
      const next = nextAbujaFix(simStep.current);
      simStep.current += 1;
      applyFix(next);
    };
    tick();
    simTimer.current = window.setInterval(tick, GPS_PUSH_INTERVAL_MS);
  }, [applyFix]);

  const startTracking = useCallback(
    async (mode: "gps" | "simulate") => {
      setEndedBanner(false);
      if (trackingRef.current && simulatingRef.current === (mode === "simulate")) {
        return;
      }

      trackingRef.current = true;
      simulatingRef.current = mode === "simulate";
      setTracking(true);
      setSimulating(mode === "simulate");
      await requestWakeLock();

      try {
        await startBusTrip({
          route_name: routeRef.current,
          driver_name: driverRef.current,
        });
      } catch (err) {
        notify(
          err instanceof Error ? err.message : "Could not start live GPS tracking.",
          "error",
        );
      }

      if (pushTimer.current == null) {
        pushTimer.current = window.setInterval(() => {
          void pushLatest();
        }, GPS_PUSH_INTERVAL_MS);
      }

      if (mode === "simulate") {
        if (watchId.current != null) {
          navigator.geolocation.clearWatch(watchId.current);
          watchId.current = null;
        }
        startSimulationClock();
        await pushLatest();
        return;
      }

      if (simTimer.current != null) {
        window.clearInterval(simTimer.current);
        simTimer.current = null;
      }

      if (!navigator.geolocation) {
        notify("This device cannot share GPS. Use Simulate Abuja Route Movement to test.", "error");
        return;
      }

      if (watchId.current == null) {
        watchId.current = navigator.geolocation.watchPosition(
          (position) => {
            const previous = latestFix.current;
            const elapsed = lastFixAt.current ? Date.now() - lastFixAt.current : 0;
            const measured = metersPerSecondToKmh(position.coords.speed);
            const speed =
              measured > 0
                ? measured
                : estimateSpeedKmh(
                    previous,
                    {
                      latitude: position.coords.latitude,
                      longitude: position.coords.longitude,
                    },
                    elapsed,
                  );
            applyFix({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              speed_kmh: speed,
            });
          },
          () => {
            notify(
              "Location permission is needed for live bus GPS. You can still use Simulate Abuja Route Movement.",
              "error",
            );
          },
          { enableHighAccuracy: true, maximumAge: 4000, timeout: 15000 },
        );
      }
    },
    [applyFix, notify, pushLatest, requestWakeLock, startSimulationClock],
  );

  const simulateAbujaRoute = useCallback(() => {
    if (onBoardRef.current < 1) return;
    void startTracking("simulate");
  }, [startTracking]);

  useEffect(() => {
    if (onBoardCount > 0) {
      void startTracking(simulatingRef.current ? "simulate" : "gps");
      return;
    }
    if (trackingRef.current) {
      void stopTracking(true);
    }
  }, [onBoardCount, startTracking, stopTracking]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible" && trackingRef.current) {
        void requestWakeLock();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [requestWakeLock]);

  useEffect(() => {
    return () => {
      trackingRef.current = false;
      clearWatchers();
      void releaseWakeLock();
    };
  }, [clearWatchers, releaseWakeLock]);

  return {
    tracking,
    simulating,
    endedBanner,
    fix,
    simulateAbujaRoute,
  };
}
