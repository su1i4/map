interface Axis {
  key: string;
  title: string;
  /** 0..100 или null — нет данных */
  value: number | null;
  attempts: number;
}

/** Карта навыков: многоугольник по осям. Оси без данных рисуются пунктиром у центра. */
import { useTranslations } from "next-intl";

export function SkillRadar({ axes, size = 320 }: { axes: Axis[]; size?: number }) {
  // Подписи осей длинные — оставляем поля по бокам шире, чем сверху и снизу
  const t = useTranslations("progress");
  const padX = 90;
  const width = size + padX * 2;
  const cx = width / 2;
  const c = size / 2;
  const r = size / 2 - 48;
  const n = axes.length;
  const point = (i: number, v: number) => {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2;
    return [cx + Math.cos(a) * r * v, c + Math.sin(a) * r * v] as const;
  };
  const poly = axes.map((ax, i) => point(i, (ax.value ?? 0) / 100).join(",")).join(" ");

  return (
    <svg
      viewBox={`0 0 ${width} ${size}`}
      className="mx-auto w-full max-w-[480px]"
      role="img"
      aria-label={t("skills")}
      data-testid="skill-radar"
    >
      {[0.25, 0.5, 0.75, 1].map((k) => (
        <polygon
          key={k}
          points={axes.map((_, i) => point(i, k).join(",")).join(" ")}
          fill="none"
          stroke="currentColor"
          className="text-line"
          strokeWidth={1}
        />
      ))}
      {axes.map((_, i) => {
        const [x, y] = point(i, 1);
        return <line key={i} x1={cx} y1={c} x2={x} y2={y} stroke="currentColor" className="text-line" strokeWidth={1} />;
      })}
      <polygon points={poly} fill="rgba(47, 122, 74, 0.25)" stroke="rgb(47, 122, 74)" strokeWidth={2} />
      {axes.map((ax, i) => {
        const [x, y] = point(i, (ax.value ?? 0) / 100);
        return ax.value === null ? null : <circle key={ax.key} cx={x} cy={y} r={3.5} fill="rgb(47, 122, 74)" />;
      })}
      {axes.map((ax, i) => {
        const [x, y] = point(i, 1.2);
        const anchor = Math.abs(x - cx) < 8 ? "middle" : x > cx ? "start" : "end";
        return (
          <text key={ax.key} x={x} y={y} textAnchor={anchor} dominantBaseline="middle" className="fill-ink text-[11px]">
            <tspan x={x} dy="-0.4em" fontWeight={600}>
              {ax.title}
            </tspan>
            <tspan x={x} dy="1.25em" className="fill-muted">
              {ax.value === null ? t("noData") : `${ax.value}% · ${ax.attempts}`}
            </tspan>
          </text>
        );
      })}
    </svg>
  );
}
