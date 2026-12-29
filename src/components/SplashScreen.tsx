import Image from "next/image";

export function SplashScreen() {
  return (
    <div
      className="splash-screen fixed inset-0 z-[80] flex min-h-dvh flex-col items-center justify-center px-6 text-center"
      role="status"
      aria-live="polite"
      aria-label="Loading ParentEase"
    >
      <div className="splash-logo">
        <Image
          src="/ParentEase-splash.png"
          alt="ParentEase"
          width={1114}
          height={299}
          className="h-12 md:h-14 w-auto object-contain"
          preload
        />
      </div>
      <p className="mt-5 text-sm font-semibold tracking-[0.18em] text-[#3B0764]/80 uppercase">
        Safe Custody. Peace of Mind.
      </p>
      <div className="mt-8 h-1.5 w-44 overflow-hidden rounded-full bg-[#3B0764]/10">
        <div className="splash-bar h-full w-full origin-left rounded-full bg-[#10B981]" />
      </div>
    </div>
  );
}
