"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { gamesApi, outcomeForUser, type GameFilters, type GameSummary } from "@/entities/game/api";
import { historyApi, type LessonHistoryItem, type PuzzleHistoryItem } from "@/entities/progress/api";
import { useThemeName } from "@/entities/puzzle/themes";
import { useLocaleTag } from "@/i18n/use-locale-tag";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/button";
import { FenThumb } from "@/shared/ui/chess/fen-thumb";

const TABS = [
  { key: "puzzles", label: "tabPuzzles" },
  { key: "games", label: "tabGames" },
  { key: "lessons", label: "tabLessons" },
] as const;
type Tab = (typeof TABS)[number]["key"];

const PAGE = 20;

export function HistoryPage() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("history");
  const tab: Tab = (TABS.find((t) => t.key === params.get("tab"))?.key ?? "puzzles") as Tab;

  const setParam = (patch: Record<string, string | null>) => {
    const q = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") q.delete(k);
      else q.set(k, v);
    }
    router.replace(`${pathname}?${q}`, { scroll: false });
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">{t("title")}</h1>
          <p className="mt-1 text-muted">{t("subtitle")}</p>
        </div>
        <Link href="/progress" className="text-sm font-medium text-muted hover:text-ink">
          {t("backProgress")}
        </Link>
      </div>
      <div className="flex gap-1 rounded-xl bg-line/50 p-1" role="tablist">
        {TABS.map((item) => (
          <button
            key={item.key}
            role="tab"
            aria-selected={tab === item.key}
            data-testid={`tab-${item.key}`}
            onClick={() => setParam({ tab: item.key, status: null, outcome: null, mode: null })}
            className={cn(
              "flex-1 rounded-lg px-3 py-2 text-sm font-semibold",
              tab === item.key ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink",
            )}
          >
            {t(item.label)}
          </button>
        ))}
      </div>
      {tab === "puzzles" && (
        <PuzzleHistory status={params.get("status") ?? ""} mode={params.get("mode") ?? ""} onFilter={setParam} />
      )}
      {tab === "games" && <GameHistory outcome={params.get("outcome") ?? ""} onFilter={setParam} />}
      {tab === "lessons" && <LessonHistory />}
    </div>
  );
}

function Select({
  label,
  value,
  options,
  onChange,
  testId,
}: {
  label: string;
  value: string;
  options: [string, string][];
  onChange: (v: string) => void;
  testId: string;
}) {
  return (
    <label className="flex items-center gap-2 text-sm text-muted">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        data-testid={testId}
        className="h-9 rounded-lg border border-line bg-card px-2 text-ink"
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

function usePaged<T>(fetcher: (offset: number) => Promise<{ items: T[]; total: number }>, key: string) {
  const [state, setState] = useState<{ key: string; items: T[]; total: number } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    fetcher(0)
      .then((r) => alive && setState({ key, ...r }))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
    // fetcher меняется вместе с key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const more = async () => {
    if (!state) return;
    setLoadingMore(true);
    try {
      const r = await fetcher(state.items.length);
      setState({ key, items: [...state.items, ...r.items], total: r.total });
    } finally {
      setLoadingMore(false);
    }
  };
  const current = state?.key === key ? state : null;
  return { data: current, more, loadingMore, error };
}

function PuzzleHistory({
  status,
  mode,
  onFilter,
}: {
  status: string;
  mode: string;
  onFilter: (p: Record<string, string | null>) => void;
}) {
  const { data, more, loadingMore, error } = usePaged<PuzzleHistoryItem>(
    (offset) => historyApi.puzzles({ status, mode, limit: PAGE, offset }),
    `${status}|${mode}`,
  );
  const t = useTranslations("history");
  const tc = useTranslations("common");
  const themeName = useThemeName();
  const tag = useLocaleTag();
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-4">
        <Select
          label={t("result")}
          value={status}
          onChange={(v) => onFilter({ status: v })}
          testId="filter-status"
          options={[
            ["", t("all")],
            ["solved", t("fSolved")],
            ["failed", t("fFailed")],
          ]}
        />
        <Select
          label={t("mode")}
          value={mode}
          onChange={(v) => onFilter({ mode: v })}
          testId="filter-mode"
          options={[
            ["", t("all")],
            ["rated", t("fRated")],
            ["theme", t("fTheme")],
            ["daily", t("fDaily")],
            ["review", t("fReview")],
            ["placement", t("fPlacement")],
          ]}
        />
      </div>
      {error ? (
        <p className="text-sm text-danger">{t("loadFailed")}</p>
      ) : !data ? (
        <p className="text-sm text-muted">{tc("loading")}</p>
      ) : data.items.length === 0 ? (
        <Empty>
          {t("puzzlesEmpty")}{" "}
          <Link href="/puzzles" className="font-semibold text-brand-600 hover:underline">
            {t("toPuzzles")}
          </Link>
        </Empty>
      ) : (
        <>
          <p className="text-sm text-muted" data-testid="history-total">
            {t("total", { n: data.total })}
          </p>
          <ul className="grid gap-3 sm:grid-cols-2" data-testid="puzzle-history">
            {data.items.map((p) => (
              <li key={p.attemptId} className="flex gap-3 rounded-2xl border border-line bg-card p-3" data-status={p.status}>
                <Link href={`/analysis?fen=${encodeURIComponent(p.fen)}`} className="w-24 shrink-0" title={t("openAnalysis")}>
                  <FenThumb fen={p.fen} flipped={p.fen.split(" ")[1] === "b"} />
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-xs font-semibold",
                        p.status === "solved" ? "bg-brand-100 text-brand-700" : "bg-danger-bg text-danger",
                      )}
                    >
                      {p.status === "solved" ? t("solved") : t("failed")}
                    </span>
                    <span className="text-sm font-semibold tabular-nums text-ink">{p.puzzleRating}</span>
                    {p.ratingDelta !== null && (
                      <span className={cn("text-xs font-semibold", p.ratingDelta >= 0 ? "text-brand-700" : "text-danger")}>
                        {p.ratingDelta >= 0 ? `+${p.ratingDelta}` : `−${Math.abs(p.ratingDelta)}`}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-muted">{p.themes.slice(0, 4).map(themeName).join(", ")}</p>
                  <p className="mt-1 text-[11px] text-muted">
                    {t(`modeName.${p.mode}`)}
                    {p.hintUsed ? t("withHint") : ""}
                    {p.finishedAt ? ` · ${new Date(p.finishedAt).toLocaleString(tag, { dateStyle: "short", timeStyle: "short" })}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          {data.items.length < data.total && (
            <Button variant="secondary" onClick={() => void more()} loading={loadingMore} data-testid="load-more">
              {tc("showMore")}
            </Button>
          )}
        </>
      )}
    </section>
  );
}


const OUTCOME = {
  win: "bg-brand-100 text-brand-700",
  loss: "bg-danger-bg text-danger",
  draw: "bg-paper text-muted",
} as const;

function GameHistory({ outcome, onFilter }: { outcome: string; onFilter: (p: Record<string, string | null>) => void }) {
  const filters: GameFilters =
    outcome === "active"
      ? { status: "active" }
      : outcome === "win" || outcome === "loss" || outcome === "draw"
        ? { outcome }
        : {};
  const { data, more, loadingMore, error } = usePaged<GameSummary>(
    (offset) => gamesApi.list(PAGE, offset, filters),
    outcome,
  );
  const t = useTranslations("history");
  const tc = useTranslations("common");
  const td = useTranslations("dashboard");
  const tg = useTranslations("game");
  const tag = useLocaleTag();
  return (
    <section className="flex flex-col gap-3">
      <Select
        label={t("outcome")}
        value={outcome}
        onChange={(v) => onFilter({ outcome: v })}
        testId="filter-outcome"
        options={[
          ["", t("all")],
          ["win", t("fWins")],
          ["loss", t("fLosses")],
          ["draw", t("fDraws")],
          ["active", t("fActive")],
        ]}
      />
      {error ? (
        <p className="text-sm text-danger">{t("gamesFailed")}</p>
      ) : !data ? (
        <p className="text-sm text-muted">{tc("loading")}</p>
      ) : data.items.length === 0 ? (
        <Empty>
          {t("gamesEmpty")}{" "}
          <Link href="/play" className="font-semibold text-brand-600 hover:underline">
            {td("playBot")}
          </Link>
        </Empty>
      ) : (
        <>
          <p className="text-sm text-muted" data-testid="history-total">
            {t("total", { n: data.total })}
          </p>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card" data-testid="game-history">
            {data.items.map((g) => {
              const o = outcomeForUser(g.result, g.userColor);
              const href = g.status === "active" ? `/play?game=${g.id}` : `/analysis?game=${g.id}`;
              return (
                <li key={g.id}>
                  <Link href={href} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-brand-50">
                    <span
                      className={cn(
                        "min-w-24 rounded-full px-2.5 py-0.5 text-center text-xs font-semibold",
                        o ? OUTCOME[o] : "bg-gold/20 text-ink",
                      )}
                    >
                      {o ? td(o) : td("unfinished")}
                    </span>
                    <span className="text-sm font-medium text-ink">
                      {td("botLine", { level: g.engineLevel, color: g.userColor })}
                    </span>
                    <span className="text-sm text-muted">
                      {td("moves", { n: Math.ceil(g.moveCount / 2) })}
                      {g.termination ? ` · ${tg(`termination.${g.termination}`)}` : ""}
                    </span>
                    {g.accuracy !== null && <span className="text-sm text-muted">{td("accuracy", { value: g.accuracy.toFixed(1) })}</span>}
                    <span className="ml-auto text-xs text-muted">
                      {new Date(g.createdAt).toLocaleDateString(tag, { day: "numeric", month: "short", year: "numeric" })}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {data.items.length < data.total && (
            <Button variant="secondary" onClick={() => void more()} loading={loadingMore} data-testid="load-more">
              {tc("showMore")}
            </Button>
          )}
        </>
      )}
    </section>
  );
}

function LessonHistory() {
  const t = useTranslations("history");
  const tc = useTranslations("common");
  const tag = useLocaleTag();
  const [items, setItems] = useState<LessonHistoryItem[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    historyApi
      .lessons()
      .then((r) => alive && setItems(r))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, []);
  if (error) return <p className="text-sm text-danger">{t("lessonsFailed")}</p>;
  if (!items) return <p className="text-sm text-muted">{tc("loading")}</p>;
  if (items.length === 0) {
    return (
      <Empty>
        {t("lessonsEmpty")}{" "}
        <Link href="/learn" className="font-semibold text-brand-600 hover:underline">
          {t("toLearn")}
        </Link>
      </Empty>
    );
  }
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card" data-testid="lesson-history">
      {items.map((l) => (
        <li key={l.slug}>
          <Link href={`/learn/${l.slug}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-brand-50">
            <span
              className={cn(
                "min-w-24 rounded-full px-2.5 py-0.5 text-center text-xs font-semibold",
                l.status === "completed" ? "bg-brand-100 text-brand-700" : "bg-gold/20 text-ink",
              )}
            >
              {l.status === "completed" ? t("lessonDone") : t("lessonInProgress")}
            </span>
            <span className="text-sm font-medium text-ink">{l.title}</span>
            <span className="text-sm text-muted">{l.courseTitle}</span>
            {l.bestScore > 0 && <span className="text-sm text-muted">{t("bestScore", { n: l.bestScore })}</span>}
            <span className="ml-auto text-xs text-muted">{new Date(l.updatedAt).toLocaleDateString(tag)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-line py-10 text-center text-sm text-muted">{children}</p>;
}
