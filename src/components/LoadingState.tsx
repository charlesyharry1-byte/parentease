export function LoadingState({
  label = "Loading live school data…",
}: {
  label?: string;
}) {
  return (
    <div className="rounded-2xl border border-indigo-100 bg-white p-6 text-center shadow-sm">
      <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-indigo-100 border-t-[#4C1D95]" />
      <p className="mt-3 text-sm font-semibold text-ink">{label}</p>
    </div>
  );
}
