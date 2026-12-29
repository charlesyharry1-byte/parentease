import { ParentEaseLogo } from "./ParentEaseLogo";

export function SplashScreen() {
  return (
    <div
      className="splash-screen fixed inset-0 z-[80] flex min-h-dvh flex-col items-center justify-center px-6 text-center"
      role="status"
      aria-live="polite"
      aria-label="Loading ParentEase"
    >
      <div className="splash-logo">
        <ParentEaseLogo variant="light" className="h-14 text-2xl sm:h-16 sm:text-3xl" />
      </div>
      <p className="mt-5 text-sm font-semibold tracking-[0.18em] text-white/85 uppercase">
        Safe Custody. Peace of Mind.
      </p>
      <div className="mt-8 h-1.5 w-44 overflow-hidden rounded-full bg-white/15">
        <div className="splash-bar h-full w-full origin-left rounded-full bg-[#10B981]" />
      </div>
    </div>
  );
}
