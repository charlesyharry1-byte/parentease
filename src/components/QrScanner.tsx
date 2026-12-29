"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  onScan: (code: string) => void;
  hint?: string;
  scannerId?: string;
};

export function QrScanner({ onScan, hint, scannerId }: Props) {
  const regionId = scannerId || "parentease-qr-reader";
  const started = useRef(false);
  const lastCode = useRef("");
  const onScanRef = useRef(onScan);
  const [status, setStatus] = useState("Starting rear camera…");
  const [cameraReady, setCameraReady] = useState(false);

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    let cancelled = false;
    let scanner: { stop: () => Promise<void>; clear: () => void } | null = null;

    async function start() {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;
        const html5QrCode = new Html5Qrcode(regionId);
        scanner = html5QrCode;
        await html5QrCode.start(
          { facingMode: "environment" },
          { fps: 8, qrbox: { width: 240, height: 240 } },
          (decoded) => {
            if (decoded && decoded !== lastCode.current) {
              lastCode.current = decoded;
              onScanRef.current(decoded);
              window.setTimeout(() => {
                lastCode.current = "";
              }, 1200);
            }
          },
          () => undefined,
        );
        started.current = true;
        if (!cancelled) {
          setCameraReady(true);
          setStatus(hint || "Point the camera at a student QR badge");
        }
      } catch {
        if (!cancelled) {
          setCameraReady(false);
          setStatus(
            "Camera unavailable. Tap a student card or use lookup to continue.",
          );
        }
      }
    }

    void start();

    return () => {
      cancelled = true;
      if (scanner && started.current) {
        scanner
          .stop()
          .then(() => scanner?.clear())
          .catch(() => undefined);
      }
    };
  }, [hint, regionId]);

  return (
    <div className="overflow-hidden rounded-2xl border border-teal-200 bg-teal-50 shadow-sm transition-all hover:shadow-md">
      <div
        id={regionId}
        className={`w-full bg-slate-900 ${cameraReady ? "min-h-[240px]" : "min-h-[88px]"}`}
      />
      <p className="px-4 py-3 text-center text-sm font-medium text-teal-900">{status}</p>
    </div>
  );
}
