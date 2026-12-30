"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download, Wallet } from "lucide-react";
import { LoadingState } from "@/components/LoadingState";
import { formatNaira } from "@/lib/format";
import { tapHaptic } from "@/lib/session";
import {
  loadBillingSummary,
  startSchoolSubscriptionPayment,
  verifySchoolSubscriptionPayment,
} from "@/lib/admin-client";
import type { BillingSummary } from "@/lib/subscription";
import type { SubscriptionInvoice } from "@/lib/types";

function downloadReceipt(invoice: SubscriptionInvoice) {
  const html =
    invoice.receipt_html ||
    `<html><body><h1>ParentEase Receipt</h1><p>${invoice.reference}</p><p>${formatNaira(invoice.amount)}</p></body></html>`;
  const blob = new Blob([html], { type: "text/html;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `parentease-receipt-${invoice.reference}.html`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function AdminBillingPage() {
  const searchParams = useSearchParams();
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [invoice, setInvoice] = useState<SubscriptionInvoice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function refreshSummary() {
    const next = await loadBillingSummary();
    setSummary(next);
    if (!invoice && next.invoices[0]) setInvoice(next.invoices[0]);
  }

  useEffect(() => {
    let cancelled = false;
    const reference = searchParams.get("reference")?.trim();
    void (async () => {
      try {
        if (reference) {
          const settled = await verifySchoolSubscriptionPayment(reference);
          if (cancelled) return;
          setSummary(settled.summary);
          setInvoice(settled.invoice);
          return;
        }
        const next = await loadBillingSummary();
        if (cancelled) return;
        setSummary(next);
        setInvoice(next.invoices[0] ?? null);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load ParentEase subscription billing.",
          );
          try {
            const next = await loadBillingSummary();
            if (!cancelled) setSummary(next);
          } catch {
            // Keep the original error.
          }
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  async function onPay() {
    tapHaptic();
    setBusy(true);
    setError(null);
    try {
      const result = await startSchoolSubscriptionPayment();
      if (result.mode === "paystack" && result.authorizationUrl) {
        window.location.href = result.authorizationUrl;
        return;
      }
      if (result.summary) setSummary(result.summary);
      if (result.invoice) setInvoice(result.invoice);
      await refreshSummary();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not settle the ParentEase subscription.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!summary && !error) {
    return <LoadingState label="Calculating the ParentEase termly bill…" />;
  }

  return (
    <div className="space-y-4">
      <section className="rounded-[1.5rem] bg-white p-4 shadow-sm">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
          Admin-Only ParentEase Billing
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">Subscription Billing</h1>
        <p className="mt-1 text-sm text-muted">
          ParentEase charges the school per child each term. Parents do not pay school
          fees in this app.
        </p>
      </section>

      {error ? (
        <p className="rounded-2xl bg-rose-50 px-3 py-3 text-sm text-rose-800">{error}</p>
      ) : null}

      {summary ? (
        <>
          <section className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm">
            <h2 className="text-lg font-bold">Termly breakdown</h2>
            <p className="text-sm">
              [{summary.standardCount}] Standard Students × ₦5,000 ={" "}
              {formatNaira(summary.standardDue)}
            </p>
            <p className="text-sm">
              [{summary.busCount}] Bus-Enabled Students × ₦8,000 ={" "}
              {formatNaira(summary.busDue)}
            </p>
            <p className="text-xl font-extrabold">
              Total Termly Subscription Due ({formatNaira(summary.totalDue)})
            </p>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-teal-50 px-3 py-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Total Paid
                </p>
                <p className="text-lg font-extrabold">{formatNaira(summary.totalPaid)}</p>
              </div>
              <div className="rounded-2xl bg-orange-50 px-3 py-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Balance Due
                </p>
                <p className="text-lg font-extrabold">{formatNaira(summary.balanceDue)}</p>
              </div>
            </div>
            <p className="text-sm text-muted">
              {summary.paidCount} paid · {summary.unpaidCount} unpaid ·{" "}
              {summary.studentCount} children on the live register
            </p>
            <p className="rounded-2xl bg-[#F8F5FF] px-3 py-3 text-sm text-[#3B0764]">
              {summary.paystackReady
                ? "Paystack is configured. The school admin completes checkout, then ParentEase marks unpaid students as paid for the term."
                : "Paystack keys are blank, so Pay School Subscription uses instant test settlement."}
            </p>
            <button
              type="button"
              disabled={busy || summary.balanceDue <= 0}
              onClick={() => void onPay()}
              className="tap flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0D9488] font-semibold text-white disabled:opacity-60"
            >
              <Wallet className="h-4 w-4" />
              {busy
                ? "Processing…"
                : summary.balanceDue <= 0
                  ? "Term subscription settled"
                  : "Pay School Subscription (Paystack)"}
            </button>
          </section>

          {invoice ? (
            <section className="space-y-3 rounded-[1.5rem] bg-white p-4 shadow-sm">
              <h2 className="text-lg font-bold">ParentEase Platform Invoice / Receipt</h2>
              <p className="text-sm text-muted">Reference {invoice.reference}</p>
              <p className="text-sm">Amount {formatNaira(invoice.amount)}</p>
              <p className="text-sm">
                {invoice.standard_count} Standard · {invoice.bus_count} Bus ·{" "}
                {invoice.payment_mode === "paystack" ? "Paystack" : "Test settlement"}
              </p>
              <button
                type="button"
                onClick={() => downloadReceipt(invoice)}
                className="tap flex w-full items-center justify-center gap-2 rounded-2xl bg-[#3B0764] font-semibold text-white"
              >
                <Download className="h-4 w-4" />
                Download receipt
              </button>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
