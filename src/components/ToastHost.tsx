"use client";

import { useData } from "@/lib/data-context";

export function ToastHost() {
  const { toasts, dismissToast } = useData();
  if (toasts.length === 0) return null;

  return (
    <div className="no-print pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:left-64">
      {toasts.map((toast) => (
        <button
          key={toast.id}
          type="button"
          onClick={() => dismissToast(toast.id)}
          className={`pointer-events-auto w-full max-w-md rounded-2xl px-4 py-3 text-left text-sm font-semibold text-white shadow-md ${
            toast.tone === "error"
              ? "bg-rose-600"
              : toast.tone === "success"
                ? "bg-[#0D9488]"
                : "bg-[#4C1D95]"
          }`}
        >
          {toast.message}
        </button>
      ))}
    </div>
  );
}
