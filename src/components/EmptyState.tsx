import type { LucideIcon } from "lucide-react";

export function EmptyState({
  icon: Icon,
  title,
  copy,
}: {
  icon: LucideIcon;
  title: string;
  copy: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 text-center shadow-sm">
      <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F5F3FF] text-[#4C1D95]">
        <Icon className="h-6 w-6" />
      </span>
      <p className="mt-3 font-bold text-ink">{title}</p>
      <p className="mt-1 text-sm text-muted">{copy}</p>
    </div>
  );
}
