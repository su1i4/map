"use client";

import { Chess } from "chess.js";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  puzzlesApi,
  type Difficulty,
  type PublicPuzzle,
  type PuzzleStats,
} from "@/entities/puzzle/api";
import { THEME_GROUPS, useThemeName, type ThemeGroupKey } from "@/entities/puzzle/themes";
import { useLocaleTag } from "@/i18n/use-locale-tag";
import { cn } from "@/shared/lib/cn";
import { ErrorAlert } from "@/shared/ui/alert";
import { ChessBoard } from "@/shared/ui/chess/chess-board";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";

const DIFFICULTIES: Difficulty[] = ["easiest", "easier", "normal", "harder", "hardest"];
/** Слабые места ищем только среди «навыков» — длина решения или фаза партии тут бесполезны */
const SKILL_GROUPS: ThemeGroupKey[] = ["mates", "tactics", "attack", "endgames"];

interface HubData {
  stats: PuzzleStats;
  themes: Map<string, number>;
  daily: { puzzle: PublicPuzzle; status: string } | null;
}

export function PuzzlesHub() {
  const [data, setData] = useState<HubData | null>(null);
  const [failed, setFailed] = useState(false);
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const t = useTranslations("puzzles");
  const tt = useTranslations("puzzleThemes");
  const themeName = useThemeName();
  const tag = useLocaleTag();

  useEffect(() => {
    let alive = true;
    Promise.all([
      puzzlesApi.stats(),
      puzzlesApi.themes(),
      puzzlesApi.daily().catch(() => null),
    ])
      .then(([stats, themes, daily]) => {
        if (!alive) return;
        setData({ stats, themes: new Map(themes.map((t) => [t.theme, t.count])), daily });
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  if (failed) return <ErrorAlert>{t("loadFailed")}</ErrorAlert>;
  if (!data) return <FullScreenLoader />;

  const { stats, themes, daily } = data;
  const total = [...themes.values()].reduce((a, b) => Math.max(a, b), 0);
  const successRate = stats.attempts ? Math.round((stats.solved / stats.attempts) * 100) : null;
  const skillThemes = new Set(THEME_GROUPS.filter((g) => SKILL_GROUPS.includes(g.key)).flatMap((g) => g.themes));
  const weak = stats.byTheme
    .filter((t) => t.attempts >= 3 && skillThemes.has(t.theme))
    .map((t) => ({ ...t, rate: t.solved / t.attempts }))
    .filter((t) => t.rate < 0.75)
    .sort((a, b) => a.rate - b.rate)
    .slice(0, 4);

  return (
    <div className="flex flex-col gap-8">
      <div className="grid gap-4 lg:grid-cols-[1fr_1fr_320px]">
        <section className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-5 lg:col-span-2">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-ink">{t("hubTitle")}</h1>
              <p className="mt-1 text-sm text-muted">{t("hubSubtitle")}</p>
            </div>
            <div className="text-right">
              <div className="text-xs text-muted">{t("yourRating")}</div>
              <div className="text-4xl font-bold tabular-nums text-brand-700" data-testid="puzzle-rating">
                {stats.rating}
                {stats.provisional && <span className="text-2xl text-muted" title={t("provisional")}>?</span>}
              </div>
              <div className="text-xs text-muted">
                {t("solvedOf", { solved: stats.solved, attempts: stats.attempts })}
                {successRate !== null ? ` · ${successRate}%` : ""}
              </div>
            </div>
          </div>
          {stats.history.length > 1 && (
            <div className="flex min-h-20 flex-1 flex-col">
              <div className="mb-1 text-xs text-muted">{t("ratingLast", { n: stats.history.length })}</div>
              <Sparkline values={stats.history} />
            </div>
          )}
          <div className="mt-auto">
            <div className="mb-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label={t("difficulty")}>
              {DIFFICULTIES.map((d) => (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={difficulty === d}
                  onClick={() => setDifficulty(d)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-medium",
                    difficulty === d ? "bg-brand-600 text-white" : "bg-paper text-muted hover:text-ink",
                  )}
                >
                  {t(`diff.${d}`)}
                </button>
              ))}
            </div>
            <Link
              href={`/puzzles/train?difficulty=${difficulty}`}
              className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-brand-600 text-base font-semibold text-white hover:bg-brand-700 sm:w-auto sm:px-8"
              data-testid="start-rated"
            >
              {t("solve")}
            </Link>
          </div>
        </section>

        {daily && <DailyCard puzzle={daily.puzzle} status={daily.status} />}
      </div>

      {total === 0 && (
        <ErrorAlert>
          {t.rich("emptyDb", { cmd: () => <code>npm run puzzles:seed</code> })}
        </ErrorAlert>
      )}

      {weak.length > 0 && (
        <section>
          <h2 className="text-lg font-bold text-ink">{t("worthTraining")}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {weak.map((w) => (
              <Link
                key={w.theme}
                href={`/puzzles/train?mode=theme&themes=${w.theme}`}
                className="rounded-2xl border border-danger/20 bg-danger-bg/60 p-4 hover:border-danger/40"
              >
                <div className="font-semibold text-ink">{themeName(w.theme)}</div>
                <div className="mt-1 text-sm text-muted">
                  {t("solvedOfPct", { solved: w.solved, attempts: w.attempts, pct: Math.round(w.rate * 100) })}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {THEME_GROUPS.map((group) => {
        const items = group.themes.filter((th) => (themes.get(th) ?? 0) > 0);
        if (!items.length) return null;
        return (
          <section key={group.key}>
            <h2 className="text-lg font-bold text-ink">{tt(`groups.${group.key}`)}</h2>
            <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" data-testid={`theme-group-${group.key}`}>
              {items.map((th) => (
                <li key={th}>
                  <Link
                    href={`/puzzles/train?mode=theme&themes=${th}`}
                    className="flex h-full flex-col justify-between rounded-2xl border border-line bg-card p-4 transition hover:-translate-y-0.5 hover:border-brand-500"
                  >
                    <span className="font-semibold text-ink">{themeName(th)}</span>
                    <span className="mt-2 text-xs text-muted">{t("count", { n: (themes.get(th) ?? 0).toLocaleString(tag) })}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {stats.recent.length > 0 && (
        <section>
          <h2 className="text-lg font-bold text-ink">{t("recent")}</h2>
          <ul className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card" data-testid="recent-puzzles">
            {stats.recent.map((r, i) => (
              <li key={`${r.puzzleId}-${i}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-sm">
                <span className={r.status === "solved" ? "text-brand-700" : "text-danger"}>
                  {r.status === "solved" ? "✓" : "✕"}
                </span>
                <span className="tabular-nums text-muted">{r.puzzleRating}</span>
                <span className="min-w-0 flex-1 truncate text-ink">
                  {r.themes.filter((t) => THEME_GROUPS.slice(0, 3).some((g) => g.themes.includes(t))).map(themeName).join(", ") || "—"}
                </span>
                {r.ratingDelta !== null && (
                  <span className={cn("font-semibold tabular-nums", r.ratingDelta >= 0 ? "text-brand-700" : "text-danger")}>
                    {r.ratingDelta >= 0 ? `+${r.ratingDelta}` : `−${Math.abs(r.ratingDelta)}`}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function DailyCard({ puzzle, status }: { puzzle: PublicPuzzle; status: string }) {
  const t = useTranslations("puzzles");
  const chess = new Chess(puzzle.fen);
  chess.move({ from: puzzle.setupMove.slice(0, 2), to: puzzle.setupMove.slice(2, 4), promotion: puzzle.setupMove[4] });
  const solverWhite = chess.turn() === "w";
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-4" data-testid="daily-card">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-ink">{t("daily")}</h2>
        {status === "solved" && <span className="text-sm font-semibold text-brand-700">{t("solvedShort")}</span>}
        {status === "failed" && <span className="text-sm text-muted">{t("attempted")}</span>}
      </div>
      <div className="mx-auto w-full max-w-[260px]">
        <ChessBoard fen={chess.fen()} movable="none" orientation={solverWhite ? "white" : "black"} id="daily-board" />
      </div>
      <p className="text-center text-sm text-muted">{t("sideToMove", { side: solverWhite ? "w" : "b" })}</p>
      <Link
        href="/puzzles/train?mode=daily"
        className="inline-flex h-10 items-center justify-center rounded-xl border border-line bg-paper text-sm font-semibold text-ink hover:bg-brand-50"
      >
        {status === "new" ? t("solveAction") : t("openAgain")}
      </Link>
    </section>
  );
}

function Sparkline({ values }: { values: number[] }) {
  const t = useTranslations("puzzles");
  const w = 300;
  const h = 48;
  const min = Math.min(...values) - 10;
  const max = Math.max(...values) + 10;
  const pts = values
    .map((v, i) => `${((i / (values.length - 1)) * w).toFixed(1)},${(h - ((v - min) / (max - min)) * h).toFixed(1)}`)
    .join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="block min-h-14 w-full flex-1 rounded-lg bg-paper" preserveAspectRatio="none" aria-label={t("ratingChart")}>
      <polyline points={pts} fill="none" stroke="#2f7a4a" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
