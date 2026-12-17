import { useTranslations } from "next-intl";
import { useLocaleTag } from "@/i18n/use-locale-tag";
import { cn } from "@/shared/lib/cn";

interface Day {
  day: string;
  total: number;
  puzzles: number;
  lessons: number;
  games: number;
  reviews: number;
}


/** Календарь активности: колонки — недели (Пн…Вс), цвет — сколько действий за день. */
export function ActivityHeatmap({ days, from, today }: { days: Day[]; from: string; today: string }) {
  const t = useTranslations("progress");
  const tag = useLocaleTag();
  const weekdays = t("weekdays").split(",");
  const formatDay = (day: string) =>
    new Date(`${day}T00:00:00Z`).toLocaleDateString(tag, { day: "numeric", month: "long", timeZone: "UTC" });
  const byDay = new Map(days.map((d) => [d.day, d]));
  // Начинаем с понедельника недели, в которую попадает from
  const start = new Date(`${from}T00:00:00Z`);
  const shift = (start.getUTCDay() + 6) % 7;
  start.setUTCDate(start.getUTCDate() - shift);
  const end = new Date(`${today}T00:00:00Z`);
  const weeks: { day: string; data?: Day; future: boolean }[][] = [];
  const cur = new Date(start);
  while (cur <= end) {
    const week: { day: string; data?: Day; future: boolean }[] = [];
    for (let i = 0; i < 7; i++) {
      const key = cur.toISOString().slice(0, 10);
      week.push({ day: key, data: byDay.get(key), future: cur > end || key < from });
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
    weeks.push(week);
  }
  const level = (n: number) => (n === 0 ? 0 : n < 3 ? 1 : n < 8 ? 2 : n < 15 ? 3 : 4);
  const COLORS = ["bg-line/60", "bg-brand-100", "bg-brand-500/50", "bg-brand-500", "bg-brand-700"];

  return (
    <div className="flex gap-2 overflow-x-auto pb-1" data-testid="activity-heatmap">
      <div className="grid shrink-0 grid-rows-7 gap-1 pt-0 text-[10px] leading-3 text-muted">
        {weekdays.map((w, i) => (
          <span key={i} className="h-3">
            {w}
          </span>
        ))}
      </div>
      <div className="flex gap-1">
        {weeks.map((week, wi) => (
          <div key={wi} className="grid grid-rows-7 gap-1">
            {week.map((d) => {
              const n = d.data?.total ?? 0;
              const title = d.data
                ? t("dayTitle", {
                    date: formatDay(d.day),
                    puzzles: d.data.puzzles,
                    lessons: d.data.lessons,
                    games: d.data.games,
                    reviews: d.data.reviews,
                  })
                : t("dayEmpty", { date: formatDay(d.day) });
              return (
                <span
                  key={d.day}
                  title={d.future ? undefined : title}
                  data-day={d.day}
                  data-count={n}
                  className={cn(
                    "size-3 rounded-[3px]",
                    d.future ? "bg-transparent" : COLORS[level(n)],
                    d.day === today && "ring-1 ring-ink/40",
                  )}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
