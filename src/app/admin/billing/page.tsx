"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, Printer, Wallet, X } from "lucide-react";
import { LoadingState } from "@/components/LoadingState";
import { formatDateTime, formatNaira } from "@/lib/format";
import { tapHaptic } from "@/lib/session";
import {
  loadBillingSummary,
  startSchoolSubscriptionPayment,
  verifySchoolSubscriptionPayment,
} from "@/lib/admin-client";
import {
  PAYSTACK_MISSING_SECRET_MESSAGE,
  type BillingSummary,
} from "@/lib/subscription";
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

function printReceipt() {
  document.body.classList.add("printing-term-receipt");
  window.print();
  window.setTimeout(() => {
    document.body.classList.remove("printing-term-receipt");
  }, 300);
}

export default function AdminBillingPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [invoice, setInvoice] = useState<SubscriptionInvoice | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const reference =
      searchParams.get("reference")?.trim() ||
      searchParams.get("trxref")?.trim() ||
      "";

    void (async () => {
      try {
        if (reference) {
          setBusy(true);
          const settled = await verifySchoolSubscriptionPayment(reference);
          if (cancelled) return;
          setSummary(settled.summary);
          setInvoice(settled.invoice);
          setReceiptOpen(true);
          setError(null);
          router.replace("/admin/billing");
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
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router, searchParams]);

  async function onPay() {
    tapHaptic();
    setBusy(true);
    setError(null);
    try {
      if (summary && !summary.paystackReady) {
        throw new Error(PAYSTACK_MISSING_SECRET_MESSAGE);
      }
      const result = await startSchoolSubscriptionPayment();
      if (!result.authorization_url) {
        throw new Error("Paystack did not return a checkout link.");
      }
      window.location.href = result.authorization_url;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not settle the ParentEase subscription.",
      );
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
            {!summary.paystackReady ? (
              <p className="rounded-2xl bg-amber-50 px-3 py-3 text-sm text-amber-900">
                {PAYSTACK_MISSING_SECRET_MESSAGE}
              </p>
            ) : (
              <p className="rounded-2xl bg-[#F8F5FF] px-3 py-3 text-sm text-[#3B0764]">
                Paystack checkout supports Card, Bank Transfer, and USSD. After payment,
                ParentEase marks unpaid students as paid for the term.
              </p>
            )}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              {summary.paystackReady ? (
                <span className="inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 sm:order-2">
                  Paystack Test Gateway Ready
                </span>
              ) : null}
              <button
                type="button"
                disabled={busy || summary.balanceDue <= 0}
                onClick={() => void onPay()}
                className="tap flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0D9488] font-semibold text-white disabled:opacity-60 sm:order-1 sm:flex-1"
              >
                <Wallet className="h-4 w-4" />
                {busy
                  ? "Processing…"
                  : summary.balanceDue <= 0
                    ? "Term subscription settled"
                    : "Pay School Subscription (Paystack)"}
              </button>
            </div>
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

      {receiptOpen && invoice && summary ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#1a1630]/55 p-3 sm:items-center">
          <div
            id="print-term-receipt"
            className="w-full max-w-lg rounded-[1.5rem] bg-white p-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-700">
                  Payment verified
                </p>
                <h2 className="mt-1 text-xl font-extrabold text-emerald-800">
                  Payment Verified — Official ParentEase Termly Receipt
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setReceiptOpen(false)}
                className="no-print rounded-full bg-slate-100 p-2 text-slate-600"
                aria-label="Close receipt"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-950">
              <p>
                <span className="font-semibold">School:</span> {summary.schoolName}
              </p>
              <p>
                <span className="font-semibold">Paystack reference:</span>{" "}
                {invoice.reference}
              </p>
              <p>
                <span className="font-semibold">Date:</span>{" "}
                {formatDateTime(invoice.created_at)}
              </p>
              <p>
                <span className="font-semibold">Standard tier:</span>{" "}
                {invoice.standard_count} × ₦5,000 ={" "}
                {formatNaira(invoice.standard_count * 5000)}
              </p>
              <p>
                <span className="font-semibold">Bus tier:</span> {invoice.bus_count} ×
                ₦8,000 = {formatNaira(invoice.bus_count * 8000)}
              </p>
              <p className="text-base font-extrabold">
                Total paid {formatNaira(invoice.amount)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => printReceipt()}
              className="tap no-print mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0D9488] font-semibold text-white"
            >
              <Printer className="h-4 w-4" />
              Print / Save Receipt
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
