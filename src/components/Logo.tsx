import Image from "next/image";

type LogoProps = {
  className?: string;
  preload?: boolean;
  framed?: "nav" | "showcase" | "plain";
};

export function Logo({
  className,
  preload = false,
  framed = "plain",
}: LogoProps) {
  const imageClass =
    className ??
    (framed === "nav"
      ? "h-12 w-auto md:h-14"
      : framed === "showcase"
        ? "h-16 w-auto"
        : "h-10 w-auto");

  const frameClass =
    framed === "nav"
      ? "inline-flex items-center rounded-2xl border border-white/20 bg-white px-3.5 py-1.5 shadow-md"
      : framed === "showcase"
        ? "inline-flex items-center justify-center rounded-2xl border border-white/20 bg-white px-5 py-3 shadow-md"
        : "inline-flex items-center";

  return (
    <span className={frameClass}>
      <Image
        src="/logo.png"
        alt="ParentEase"
        width={2880}
        height={992}
        preload={preload}
        className={`${imageClass} mix-blend-multiply`}
        style={{ width: "auto" }}
      />
    </span>
  );
}
