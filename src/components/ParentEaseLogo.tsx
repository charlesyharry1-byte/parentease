import Image from "next/image";

type ParentEaseLogoProps = {
  variant?: "light" | "dark";
  className?: string;
  compact?: boolean;
};

export function ParentEaseLogo({
  variant = "dark",
  className,
  compact = false,
}: ParentEaseLogoProps) {
  const src = compact
    ? variant === "light"
      ? "/logo-compact-white.png"
      : "/logo-compact.png"
    : variant === "light"
      ? "/logo-white.png"
      : "/logo.png";

  return (
    <Image
      src={src}
      alt="ParentEase"
      width={1880}
      height={compact ? 234 : 409}
      className={`w-auto max-w-full object-contain ${
        className ?? (compact ? "h-6 md:h-7" : "h-10 md:h-12")
      }`}
      preload
    />
  );
}
