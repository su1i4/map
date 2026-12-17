"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { progressApi, type Overview } from "@/entities/progress/api";
import { useAchievementText, useRecommendationText } from "@/entities/progress/i18n";
import { useThemeName } from "@/entities/puzzle/themes";
import { useLocaleTag } from "@/i18n/use-locale-tag";
import { ApiError } from "@/shared/api/errors";
import { cn } from "@/shared/lib/cn";
import { useErrorText } from "@/shared/lib/messages";
import { ErrorAlert } from "@/shared/ui/alert";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";
import { ActivityHeatmap, SkillRadar, Sparkline } from "@/widgets/progress-charts";

const SKILL_KEYS = {
  mate: 1,
  tactics: 1,
  attack: 1,
  defense: 1,
  opening: 1,
  middlegame: 1,
  endgame: 1,
} as const;

export function ProgressPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const t = useTranslations("progress");
  const errText = useErrorText();
  const themeName = useThemeName();
  const recText = useRecommendationText();
  const achText = useAchievementText();
  const tag = useLocaleTag();
  const skillTitle = (key: string, fallback: string) =>
    key in SKILL_KEYS ? t(`skill.${key as keyof typeof SKILL_KEYS}`) : fallback;

  useEffect(() => {
    let alive = true;
    progressApi
      .overview()
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e instanceof ApiError ? e.code : "UNKNOWN_ERROR"));
    return () => {
      alive = false;
    };
  }, []);

  if (error) return <ErrorAlert>{errText(error)}</ErrorAlert>;
  if (!data) return <FullScreenLoader />;

  const unlocked = data.achievements.filter((a) => a.unlockedAt).length;
  const gamesTotal = data.games.finished;

  return (
    <div className="flex flex-col gap-6" data-testid="progress-page">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">{t("title")}</h1>
          <p className="mt-1 text-muted">{t("subtitle")}</p>
        </div>
        <nav className="flex gap-2 text-sm">
          <Link href="/history" className="rounded-xl border border-line bg-card px-4 py-2 font-semibold text-ink hover:bg-brand-50">
            {t("history")}
          </Link>
          <Link href="/favorites" className="rounded-xl border border-line bg-card px-4 py-2 font-semibold text-ink hover:bg-brand-50">
            {t("favorites")}
          </Link>
        </nav>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={t("level")} testId="stat-level">
          <span className="text-3xl font-bold text-ink">{data.level.level}</span>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-line" title={t("xpOf", { current: data.level.current, next: data.level.next })}>
            <div className="h-full rounded-full bg-gold" style={{ width: `${(data.level.current / data.level.next) * 100}%` }} />
          </div>
          <p className="mt-1 text-xs text-muted">
            {t("xpLine", { xp: data.xp, left: data.level.next - data.level.current })}
          </p>
        </Stat>
        <Stat label={t("streak")} testId="stat-streak">
          <span className="text-3xl font-bold text-ink">
            {data.streak.current > 0 ? "🔥 " : ""}
            {data.streak.current}
          </span>
          <p className="mt-1 text-xs text-muted">
            {data.streak.activeToday ? t("streakToday") : data.streak.current > 0 ? t("streakKeep") : t("streakStart")}
            {" · "}
            {t("record", { n: data.streak.best })}
          </p>
        </Stat>
        <Stat label={t("puzzleRating")} testId="stat-rating">
          <span className="text-3xl font-bold text-ink">
            {data.puzzles.rating}
            {data.puzzles.provisional && <span className="text-lg text-muted">?</span>}
          </span>
          <p className="mt-1 text-xs text-muted">
            {t("solvedOf", { solved: data.puzzles.solved, attempts: data.puzzles.attempts })}
          </p>
        </Stat>
        <Stat label={t("reviews")} testId="stat-reviews">
          <span className="text-3xl font-bold text-ink">{data.reviews.due}</span>
          <p className="mt-1 text-xs text-muted">
            {t("reviewsLine", { active: data.reviews.active, mastered: data.reviews.mastered })}
          </p>
          {data.reviews.due > 0 && (
            <Link href="/review" className="mt-2 inline-block text-sm font-semibold text-brand-600 hover:underline" data-testid="start-review">
              {t("reviewNow")}
            </Link>
          )}
        </Stat>
      </section>

      {data.recommendations.length > 0 && (
        <section>
          <h2 className="text-lg font-bold text-ink">{t("whatNext")}</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="recommendations">
            {data.recommendations.map((r) => (
              <li key={r.kind}>
                <Link
                  href={r.href}
                  data-kind={r.kind}
                  className="block h-full rounded-2xl border border-line bg-card p-4 transition hover:-translate-y-0.5 hover:border-brand-500"
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">{recText(r).title}</p>
                  <p className="mt-1 font-semibold text-ink">{recText(r).text}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Card title={t("activity")}>
        <ActivityHeatmap days={data.activity} from={data.activityFrom} today={data.today} />
        <p className="mt-2 text-xs text-muted">{t("activityHint")}</p>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={t("skills")}>
          {data.skills.some((s) => s.attempts > 0) ? (
            <SkillRadar
              axes={data.skills.map((s) => ({ key: s.key, title: skillTitle(s.key, s.title), value: s.percent, attempts: s.attempts }))}
            />
          ) : (
            <Empty>{t("skillsEmpty")}</Empty>
          )}
          {data.weakThemes.length > 0 && (
            <div className="mt-4">
              <p className="text-sm font-semibold text-ink">{t("weakThemes")}</p>
              <ul className="mt-2 flex flex-wrap gap-2" data-testid="weak-themes">
                {data.weakThemes.map((t) => (
                  <li key={t.theme}>
                    <Link
                      href={`/puzzles/train?mode=theme&themes=${t.theme}`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-danger-bg px-3 py-1 text-xs font-medium text-ink hover:underline"
                    >
                      {themeName(t.theme)} · {t.percent}%
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <div className="flex flex-col gap-6">
          <Card title={t("ratingChartTitle")}>
            <Sparkline values={data.puzzles.history} />
          </Card>
          <Card title={t("phasesTitle")}>
            {data.games.reviewed === 0 ? (
              <Empty>
                {t.rich("phasesEmpty", {
                  link: (chunks) => (
                    <Link href="/analysis" className="font-semibold text-brand-600 hover:underline">
                      {chunks}
                    </Link>
                  ),
                })}
              </Empty>
            ) : (
              <ul className="flex flex-col gap-3" data-testid="phases">
                {data.phases.map((p) => (
                  <li key={p.phase}>
                    <div className="flex justify-between text-sm">
                      <span className="font-medium text-ink">{t(`phase.${p.phase}`)}</span>
                      <span className="tabular-nums text-muted">
                        {p.accuracy === null ? t("noMoves") : `${p.accuracy}%`}
                        {p.mistakes + p.blunders > 0 && t("phaseErrors", { mistakes: p.mistakes, blunders: p.blunders })}
                      </span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-line">
                      <div
                        className={cn(
                          "h-full rounded-full",
                          (p.accuracy ?? 0) >= 85 ? "bg-brand-500" : (p.accuracy ?? 0) >= 70 ? "bg-gold" : "bg-danger",
                        )}
                        style={{ width: `${p.accuracy ?? 0}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-muted">
              {t("gamesLine", {
                total: gamesTotal,
                wins: data.games.wins,
                losses: data.games.losses,
                draws: data.games.draws,
                reviewed: data.games.reviewed,
              })}
            </p>
          </Card>
          <Card title={t("learning")}>
            <p className="text-sm text-ink">
              {t.rich("lessonsDone", {
                done: data.lessons.completed,
                total: data.lessons.total,
                b: (chunks) => <span className="font-semibold">{chunks}</span>,
              })}
            </p>
            {data.lessons.next && (
              <Link href={`/learn/${data.lessons.next.slug}`} className="mt-2 inline-block text-sm font-semibold text-brand-600 hover:underline">
                {t("nextLesson", { title: data.lessons.next.title })}
              </Link>
            )}
          </Card>
        </div>
      </div>

      <Card title={t("achievementsTitle", { unlocked, total: data.achievements.length })}>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="achievements">
          {data.achievements.map((a) => (
            <li
              key={a.code}
              data-code={a.code}
              data-unlocked={a.unlockedAt ? "1" : "0"}
              className={cn(
                "flex items-start gap-3 rounded-xl border p-3",
                a.unlockedAt ? "border-gold/50 bg-gold/10" : "border-line bg-paper opacity-60",
              )}
            >
              <span className={cn("text-2xl", !a.unlockedAt && "grayscale")} aria-hidden>
                {a.icon}
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">{achText(a).title}</p>
                <p className="text-xs text-muted">{achText(a).text}</p>
                {a.unlockedAt && (
                  <p className="mt-0.5 text-[11px] text-muted">{new Date(a.unlockedAt).toLocaleDateString(tag)}</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function Stat({ label, children, testId }: { label: string; children: React.ReactNode; testId: string }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-5" data-testid={testId}>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-card p-5">
      <h2 className="mb-3 text-lg font-bold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-sm text-muted">{children}</p>;
}
