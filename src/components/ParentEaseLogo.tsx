type ParentEaseLogoProps = {
  variant?: "light" | "dark";
  className?: string;
  markOnly?: boolean;
};

const PALETTE = {
  light: {
    wordmark: "#FFFFFF",
    accent: "#10B981",
  },
  dark: {
    wordmark: "#3B0764",
    accent: "#0D9488",
  },
} as const;

export function ParentEaseLogo({
  variant = "dark",
  className,
  markOnly = false,
}: ParentEaseLogoProps) {
  const colors = PALETTE[variant];

  return (
    <span
      className={`inline-flex items-center gap-2 ${className ?? "h-10"}`}
      role="img"
      aria-label="ParentEase"
    >
      <svg
        viewBox="0 0 48 48"
        className="h-full w-auto shrink-0"
        aria-hidden="true"
      >
        <path
          d="M18.2 8.4c-6.4 4.6-6.4 26.6 0 31.2"
          fill="none"
          stroke={colors.accent}
          strokeWidth="3.4"
          strokeLinecap="round"
        />
        <path
          d="M29.8 8.4c6.4 4.6 6.4 26.6 0 31.2"
          fill="none"
          stroke={colors.accent}
          strokeWidth="3.4"
          strokeLinecap="round"
        />
        <circle cx="24" cy="16.2" r="3.15" fill={colors.accent} />
        <path
          d="M17.8 27.4 22.1 31.6 31.2 21.4"
          fill="none"
          stroke={colors.wordmark}
          strokeWidth="3.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {markOnly ? null : (
        <span
          className="whitespace-nowrap text-[1.35em] font-extrabold leading-none tracking-[-0.04em]"
          style={{
            color: colors.wordmark,
            fontFamily: "var(--font-poppins), Poppins, sans-serif",
          }}
        >
          ParentEase
          <span style={{ color: colors.accent }}>.</span>
        </span>
      )}
    </span>
  );
}
