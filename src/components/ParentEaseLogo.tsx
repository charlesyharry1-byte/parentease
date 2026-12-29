import Image from "next/image";

type ParentEaseLogoProps = {
  variant?: "default" | "neutral";
  className?: string;
};

export function ParentEaseLogo({
  variant = "default",
  className,
}: ParentEaseLogoProps) {
  const src =
    variant === "neutral"
      ? "/ParentEase-logo-neutral.png"
      : "/ParentEase-logo.png";

  const sizeClass =
    variant === "neutral"
      ? "h-6 md:h-7 w-auto object-contain"
      : "h-7 w-auto object-contain";

  return (
    <Image
      src={src}
      alt="ParentEase"
      width={1070}
      height={236}
      className={`max-w-full ${className ?? sizeClass}`}
      preload
    />
  );
}
