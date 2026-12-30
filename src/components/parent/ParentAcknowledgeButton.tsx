"use client";

import { useState } from "react";
import { acknowledgedBadgeLabel } from "@/lib/delivery-status";
import { tapHaptic } from "@/lib/session";
import { acknowledgeParentUpdate } from "@/lib/store";

export function ParentAcknowledgeButton({
  source,
  logId,
  acknowledged,
  acknowledgedAt,
  onAcknowledged,
}: {
  source: "scan" | "care";
  logId: string;
  acknowledged: boolean;
  acknowledgedAt: string | null;
  onAcknowledged?: (acknowledgedAt: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [localAt, setLocalAt] = useState<string | null>(acknowledgedAt);
  const [localAck, setLocalAck] = useState(acknowledged);
  const [error, setError] = useState<string | null>(null);

  if (localAck || acknowledged) {
    return (
      <span className="mt-2 inline-flex rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white">
        {acknowledgedBadgeLabel(localAt || acknowledgedAt)}
      </span>
    );
  }

  return (
    <div className="mt-2">
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          tapHaptic();
          setBusy(true);
          setError(null);
          void acknowledgeParentUpdate({ source, log_id: logId })
            .then((result) => {
              setLocalAck(true);
              setLocalAt(result.acknowledged_at);
              onAcknowledged?.(result.acknowledged_at);
            })
            .catch((err) => {
              setError(
                err instanceof Error
                  ? err.message
                  : "Could not acknowledge this update.",
              );
            })
            .finally(() => setBusy(false));
        }}
        className="tap inline-flex items-center justify-center rounded-full bg-[#3B0764] px-3 py-2 text-xs font-bold text-white disabled:opacity-60"
      >
        {busy ? "Saving…" : "Confirm / Acknowledge"}
      </button>
      {error ? <p className="mt-1 text-xs text-rose-700">{error}</p> : null}
    </div>
  );
}
