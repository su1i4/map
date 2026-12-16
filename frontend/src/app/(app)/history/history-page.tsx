"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  gamesApi,
  outcomeForUser,
  TERMINATION_TEXT,
  type GameFilters,
  type GameSummary,
} from "@/entities/game/api";
import { historyApi, type LessonHistoryItem, type PuzzleHistoryItem } from "@/entities/progress/api";
import { themeName } from "@/entities/puzzle/themes";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/button";
import { FenThumb } from "@/shared/ui/chess/fen-thumb";

const TABS = [
  { key: "puzzles", label: "Задачи" },
  { key: "games", label: "Партии" },
  { key: "lessons", label: "Уроки" },
] as const;
type Tab = (typeof TABS)[number]["key"];

const PAGE = 20;

export function HistoryPage() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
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
          <h1 className="text-3xl font-bold tracking-tight text-ink">История</h1>
          <p className="mt-1 text-muted">Решённые задачи, сыгранные партии и уроки</p>
        </div>
        <Link href="/progress" className="text-sm font-medium text-muted hover:text-ink">
          ← Прогресс
        </Link>
      </div>
      <div className="flex gap-1 rounded-xl bg-line/50 p-1" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            data-testid={`tab-${t.key}`}
            onClick={() => setParam({ tab: t.key, status: null, outcome: null, mode: null })}
            className={cn(
              "flex-1 rounded-lg px-3 py-2 text-sm font-semibold",
              tab === t.key ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink",
            )}
          >
            {t.label}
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
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-4">
        <Select
          label="Результат"
          value={status}
          onChange={(v) => onFilter({ status: v })}
          testId="filter-status"
          options={[
            ["", "Все"],
            ["solved", "Решённые"],
            ["failed", "Нерешённые"],
          ]}
        />
        <Select
          label="Режим"
          value={mode}
          onChange={(v) => onFilter({ mode: v })}
          testId="filter-mode"
          options={[
            ["", "Все"],
            ["rated", "Рейтинговые"],
            ["theme", "По темам"],
            ["daily", "Задача дня"],
            ["review", "Повтор ошибок"],
            ["placement", "Тест уровня"],
          ]}
        />
      </div>
      {error ? (
        <p className="text-sm text-danger">Не удалось загрузить историю</p>
      ) : !data ? (
        <p className="text-sm text-muted">Загрузка…</p>
      ) : data.items.length === 0 ? (
        <Empty>
          Здесь будут решённые задачи.{" "}
          <Link href="/puzzles" className="font-semibold text-brand-600 hover:underline">
            К задачам
          </Link>
        </Empty>
      ) : (
        <>
          <p className="text-sm text-muted" data-testid="history-total">
            Всего: {data.total}
          </p>
          <ul className="grid gap-3 sm:grid-cols-2" data-testid="puzzle-history">
            {data.items.map((p) => (
              <li key={p.attemptId} className="flex gap-3 rounded-2xl border border-line bg-card p-3" data-status={p.status}>
                <Link href={`/analysis?fen=${encodeURIComponent(p.fen)}`} className="w-24 shrink-0" title="Открыть в анализе">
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
                      {p.status === "solved" ? "Решена" : "Не решена"}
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
                    {MODE_NAMES[p.mode] ?? p.mode}
                    {p.hintUsed ? " · с подсказкой" : ""}
                    {p.finishedAt ? ` · ${new Date(p.finishedAt).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" })}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          {data.items.length < data.total && (
            <Button variant="secondary" onClick={() => void more()} loading={loadingMore} data-testid="load-more">
              Показать ещё
            </Button>
          )}
        </>
      )}
    </section>
  );
}

const MODE_NAMES: Record<string, string> = {
  rated: "Рейтинговая",
  theme: "По теме",
  daily: "Задача дня",
  review: "Повтор ошибок",
  placement: "Тест уровня",
};

const OUTCOME = {
  win: { text: "Победа", cls: "bg-brand-100 text-brand-700" },
  loss: { text: "Поражение", cls: "bg-danger-bg text-danger" },
  draw: { text: "Ничья", cls: "bg-paper text-muted" },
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
  return (
    <section className="flex flex-col gap-3">
      <Select
        label="Исход"
        value={outcome}
        onChange={(v) => onFilter({ outcome: v })}
        testId="filter-outcome"
        options={[
          ["", "Все"],
          ["win", "Победы"],
          ["loss", "Поражения"],
          ["draw", "Ничьи"],
          ["active", "Незаконченные"],
        ]}
      />
      {error ? (
        <p className="text-sm text-danger">Не удалось загрузить партии</p>
      ) : !data ? (
        <p className="text-sm text-muted">Загрузка…</p>
      ) : data.items.length === 0 ? (
        <Empty>
          Партий нет.{" "}
          <Link href="/play" className="font-semibold text-brand-600 hover:underline">
            Сыграть с ботом
          </Link>
        </Empty>
      ) : (
        <>
          <p className="text-sm text-muted" data-testid="history-total">
            Всего: {data.total}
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
                        o ? OUTCOME[o].cls : "bg-gold/20 text-ink",
                      )}
                    >
                      {o ? OUTCOME[o].text : "Не закончена"}
                    </span>
                    <span className="text-sm font-medium text-ink">
                      Бот {g.engineLevel} · {g.userColor === "w" ? "белыми" : "чёрными"}
                    </span>
                    <span className="text-sm text-muted">
                      {Math.ceil(g.moveCount / 2)} ход.
                      {g.termination ? ` · ${TERMINATION_TEXT[g.termination]}` : ""}
                    </span>
                    {g.accuracy !== null && <span className="text-sm text-muted">точность {g.accuracy.toFixed(1)}%</span>}
                    <span className="ml-auto text-xs text-muted">
                      {new Date(g.createdAt).toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "numeric" })}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {data.items.length < data.total && (
            <Button variant="secondary" onClick={() => void more()} loading={loadingMore} data-testid="load-more">
              Показать ещё
            </Button>
          )}
        </>
      )}
    </section>
  );
}

function LessonHistory() {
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
  if (error) return <p className="text-sm text-danger">Не удалось загрузить уроки</p>;
  if (!items) return <p className="text-sm text-muted">Загрузка…</p>;
  if (items.length === 0) {
    return (
      <Empty>
        Вы ещё не начинали уроки.{" "}
        <Link href="/learn" className="font-semibold text-brand-600 hover:underline">
          К обучению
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
              {l.status === "completed" ? "Пройден" : "В процессе"}
            </span>
            <span className="text-sm font-medium text-ink">{l.title}</span>
            <span className="text-sm text-muted">{l.courseTitle}</span>
            {l.bestScore > 0 && <span className="text-sm text-muted">лучший результат {l.bestScore}%</span>}
            <span className="ml-auto text-xs text-muted">{new Date(l.updatedAt).toLocaleDateString("ru-RU")}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-line py-10 text-center text-sm text-muted">{children}</p>;
}
