import { useTranslations } from "next-intl";

/** Линия рейтинга по последним задачам. */
export function Sparkline({ values, height = 64 }: { values: number[]; height?: number }) {
  const t = useTranslations("progress");
  if (values.length < 2) {
    return <p className="text-sm text-muted">{t("ratingChartEmpty")}</p>;
  }
  const w = 300;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, height - 4 - ((v - min) / span) * (height - 8)]);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const up = values[values.length - 1] >= values[0];
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="h-16 w-full" preserveAspectRatio="none" role="img" aria-label={t("ratingChart")}>
      <path d={d} fill="none" stroke={up ? "rgb(47, 122, 74)" : "rgb(220, 38, 38)"} strokeWidth={2} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
