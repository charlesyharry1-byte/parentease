import { ParentEaseLogo } from "./ParentEaseLogo";

type LogoProps = {
  className?: string;
  preload?: boolean;
  framed?: "nav" | "showcase" | "plain";
  variant?: "light" | "dark";
};

export function Logo({
  className,
  framed = "plain",
  variant,
}: LogoProps) {
  const resolvedVariant =
    variant ?? (framed === "plain" ? "dark" : "light");

  return (
    <ParentEaseLogo
      variant={resolvedVariant}
      className={className}
    />
  );
}
