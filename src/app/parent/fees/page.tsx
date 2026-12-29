"use client";

import { useEffect, useState } from "react";
import { Wallet } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { LoadingState } from "@/components/LoadingState";
import { useData } from "@/lib/data-context";
import { formatNaira } from "@/lib/format";
import { tapHaptic } from "@/lib/session";
import { useParentPortal } from "@/lib/parent-portal-context";

export default function ParentFeesPage() {
  const { ready, settleFees, refresh } = useData();
  const { selected, ready: portalReady } = useParentPortal();
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    if (!ready) return;
    void refresh({ silent: true });
  }, [ready, refresh]);

  async function onPay() {
    if (!selected) return;
    tapHaptic();
    setPaying(true);
    try {
      await settleFees(selected.id);
    } catch {
      // Toast is shown by the data layer.
    } finally {
      setPaying(false);
    }
  }

  if (!ready || !portalReady) return <LoadingState label="Opening school fees…" />;

  if (!selected) {
    return (
      <EmptyState
        icon={Wallet}
        title="No linked children"
        copy="This WhatsApp number is not on the student register."
      />
    );
  }

  const paid = Math.max(selected.term_fee - selected.fee_balance, 0);
  const history = [
    {
      id: "term-fee",
      label: "Termly fee invoice",
      amount: selected.term_fee,
      detail: "Current term charges",
    },
    ...(paid > 0
      ? [
          {
            id: "paid",
            label: selected.fee_balance <= 0 ? "Term fees cleared" : "Amount paid",
            amount: paid,
            detail: "Recorded against this child’s term balance",
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-4">
      <section className="rounded-[1.5rem] bg-white p-4 shadow-sm">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
          School Fees & Receipts
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">{selected.full_name}</h1>
        <p className="mt-1 text-sm text-muted">
          Termly fee, amount paid, remaining balance, and online payment.
        </p>
      </section>

      <section
        className={`space-y-2 rounded-[1.5rem] p-4 ${
          selected.fee_balance > 0 ? "bg-rose-50" : "bg-teal-50"
        }`}
      >
        <h2 className="flex items-center gap-2 font-bold">
          <Wallet className="h-4 w-4" />
          Fee balance
        </h2>
        <p className="text-sm">Termly fee {formatNaira(selected.term_fee)}</p>
        <p className="text-sm">Amount paid {formatNaira(paid)}</p>
        <p className="text-lg font-extrabold">
          Remaining balance {formatNaira(selected.fee_balance)}
        </p>
        <button
          type="button"
          disabled={selected.fee_balance <= 0 || paying}
          onClick={() => void onPay()}
          className="tap mt-2 w-full rounded-2xl bg-[#0D9488] font-semibold text-white disabled:opacity-50"
        >
          {paying
            ? "Recording payment…"
            : selected.fee_balance <= 0
              ? "Fees Cleared"
              : "Pay with Paystack"}
        </button>
      </section>

      <section className="space-y-2 rounded-[1.5rem] bg-white p-4 shadow-sm">
        <h2 className="font-bold">Payment history</h2>
        {history.map((item) => (
          <div key={item.id} className="rounded-2xl bg-[#F8F5FF] px-3 py-3">
            <div className="flex items-center justify-between gap-3">
              <p className="font-semibold">{item.label}</p>
              <p className="font-bold">{formatNaira(item.amount)}</p>
            </div>
            <p className="mt-1 text-sm text-muted">{item.detail}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
