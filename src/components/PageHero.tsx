type HeroStat = {
  label: string;
  value: string;
  accent?: "teal" | "amber" | "rose" | "indigo";
};

const ACCENT: Record<NonNullable<HeroStat["accent"]>, string> = {
  teal: "bg-[#0D9488] text-white",
  amber: "bg-[#F97316] text-white",
  rose: "bg-rose-600 text-white",
  indigo: "bg-indigo-500 text-white",
};

export function PageHero({
  eyebrow,
  title,
  copy,
  stats,
}: {
  eyebrow: string;
  title: string;
  copy: string;
  stats: HeroStat[];
}) {
  return (
    <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#2E1065] via-[#4C1D95] to-[#0F766E] p-5 text-white shadow-md">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/80">
        {eyebrow}
      </p>
      <h1 className="mt-1 text-2xl font-extrabold">{title}</h1>
      <p className="mt-1 text-sm leading-6 text-white/80">{copy}</p>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl bg-white/10 px-3 py-3 shadow-sm backdrop-blur"
          >
            <span
              className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                ACCENT[stat.accent ?? "teal"]
              }`}
            >
              {stat.label}
            </span>
            <p className="mt-2 text-xl font-extrabold">{stat.value}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
