import { ParentEaseLogo } from "./ParentEaseLogo";

type LogoProps = {
  className?: string;
  preload?: boolean;
  framed?: "nav" | "showcase" | "plain";
  variant?: "default" | "neutral";
};

export function Logo({
  className,
  framed = "plain",
  variant,
}: LogoProps) {
  const resolvedVariant =
    variant ?? (framed === "plain" ? "default" : "neutral");

  return (
    <ParentEaseLogo
      variant={resolvedVariant}
      className={className}
    />
  );
}
