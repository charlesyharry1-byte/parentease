import Image from "next/image";

type ParentEaseLogoProps = {
  variant?: "light" | "dark";
  className?: string;
};

export function ParentEaseLogo({
  variant = "dark",
  className,
}: ParentEaseLogoProps) {
  const src = variant === "light" ? "/logo-white.png" : "/logo.png";

  return (
    <Image
      src={src}
      alt="ParentEase"
      width={1880}
      height={409}
      className={`w-auto max-w-full object-contain ${className ?? "h-11 md:h-13"}`}
      preload
    />
  );
}
