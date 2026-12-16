"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { UpgradeNotice } from "@/entities/billing/ui/upgrade-notice";
import { themeName } from "@/entities/puzzle/themes";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/button";
import { ErrorAlert } from "@/shared/ui/alert";
import { ChessBoard } from "@/shared/ui/chess/chess-board";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";
import type { usePuzzleTrainer } from "../model/use-puzzle-trainer";

type Trainer = ReturnType<typeof usePuzzleTrainer>;

interface Props {
  t: Trainer;
  title: string;
  backHref?: string;
  /** Своё действие «дальше» (повтор ошибок, тест уровня) */
  onNext?: () => void;
  nextLabel?: string;
  /** Без подсказки и без «Сдаться» → «Не знаю» (тест уровня) */
  testMode?: boolean;
  /** Что показать, когда задач больше нет */
  emptyView?: ReactNode;
  /** Дополнительные кнопки (например, «В избранное») */
  extra?: ReactNode;
}

const RED = "rgba(220, 38, 38, 0.55)";
const GOLD = "rgba(199, 154, 58, 0.75)";

export function TrainerView({
  t,
  title,
  backHref = "/puzzles",
  onNext,
  nextLabel = "Следующая задача →",
  testMode = false,
  emptyView,
  extra,
}: Props) {
  const goNext = onNext ?? (() => void t.next());
  const [showThemes, setShowThemes] = useState(false);

  if (t.phase === "loading" && !t.started) return <FullScreenLoader />;
  if (t.phase === "limit") {
    return (
      <div className="mx-auto flex max-w-md flex-col gap-4 py-12" data-testid="trainer-limit">
        <UpgradeNotice
          title="На сегодня бесплатные задачи закончились"
          text="Завтра лимит обновится. Задача дня и повтор ошибок доступны и сейчас — а с Premium задач без ограничений."
        />
        <div className="flex gap-3 text-sm font-semibold">
          <Link href="/puzzles/train?mode=daily" className="text-brand-600 hover:underline">
            Задача дня
          </Link>
          <Link href="/review" className="text-brand-600 hover:underline">
            Повтор ошибок
          </Link>
        </div>
      </div>
    );
  }
  if (t.phase === "empty") {
    if (emptyView) return <>{emptyView}</>;
    return (
      <div className="mx-auto max-w-md py-16 text-center" data-testid="trainer-empty">
        <p className="text-5xl" aria-hidden>
          🧩
        </p>
        <h1 className="mt-4 text-xl font-bold text-ink">Задач по этой теме пока нет</h1>
        <p className="mt-2 text-muted">Загрузите базу задач Lichess (см. README) или выберите другую тему.</p>
        <Link
          href={backHref}
          className="mt-6 inline-flex h-11 items-center rounded-xl bg-brand-600 px-5 font-semibold text-white"
        >
          К темам
        </Link>
      </div>
    );
  }
  if (t.phase === "error" && !t.started) {
    return (
      <div className="mx-auto max-w-md py-10">
        <ErrorAlert>{t.error}</ErrorAlert>
        <Button className="mt-4" onClick={() => void t.next()}>
          Попробовать ещё раз
        </Button>
      </div>
    );
  }
  if (!t.started || !t.position || !t.solverColor) return <FullScreenLoader />;

  const p = t.started.puzzle;
  const highlights: Record<string, string> = {};
  if (t.wrongMove) {
    highlights[t.wrongMove.slice(0, 2)] = RED;
    highlights[t.wrongMove.slice(2, 4)] = RED;
  }
  if (t.hintSquare) highlights[t.hintSquare] = GOLD;
  const sideName = t.solverColor === "w" ? "белых" : "чёрных";
  const done = t.phase === "solved" || t.phase === "failed";
  const delta = t.ratingChange ? t.ratingChange.after - t.ratingChange.before : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="mx-auto w-full max-w-[min(640px,calc(100dvh-170px))] min-w-[280px]">
        <ChessBoard
          fen={t.position.fen}
          orientation={t.solverColor === "w" ? "white" : "black"}
          movable={t.phase === "solving" ? t.solverColor : "none"}
          onMove={t.userMove}
          lastMove={t.wrongMove ? null : t.position.lastMove}
          highlights={highlights}
          id="puzzle-board"
        />
      </div>

      <aside className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <Link href={backHref} className="text-sm font-medium text-muted hover:text-ink">
            ← {title}
          </Link>
          {t.streak > 1 && (
            <span
              className="rounded-full bg-gold/20 px-2.5 py-0.5 text-xs font-semibold text-ink"
              title="Решено подряд"
            >
              🔥 {t.streak} подряд
            </span>
          )}
        </div>

        <section
          className={cn(
            "rounded-2xl border p-5 transition-colors",
            t.phase === "solved" && "border-brand-500/40 bg-brand-50",
            t.phase === "failed" && "border-danger/20 bg-danger-bg",
            !done && "border-line bg-card",
          )}
          data-testid="puzzle-status"
          data-phase={t.phase}
        >
          {t.phase === "solved" ? (
            <>
              <p className="text-xl font-bold text-brand-700">✓ Решено!</p>
              <RatingLine delta={delta} after={t.ratingChange?.after} rated={t.rated} />
            </>
          ) : t.phase === "failed" ? (
            <>
              <p className="text-xl font-bold text-danger">✕ Не то</p>
              <p className="mt-1 text-sm text-muted">
                {t.showingSolution ? "Смотрите решение на доске" : "Посмотрите решение и попробуйте следующую"}
              </p>
              <RatingLine delta={delta} after={t.ratingChange?.after} rated={t.rated} />
            </>
          ) : (
            <>
              <p className="text-xl font-bold text-ink">
                {t.phase === "loading" ? "Загрузка…" : t.phase === "intro" ? "Соперник ходит…" : `Ход ${sideName}`}
              </p>
              <p className="mt-1 text-sm text-muted">
                Найдите лучший ход
                {p.solutionLength > 1 ? ` · решение в ${p.solutionLength} хода` : ""}
              </p>
              {!t.rated && !testMode && <p className="mt-2 text-xs text-muted">Без рейтинга (подсказка или повтор)</p>}
            </>
          )}
        </section>

        {t.error && (
          <ErrorAlert>
            {t.error}{" "}
            <button className="font-semibold underline" onClick={t.clearError}>
              Скрыть
            </button>
          </ErrorAlert>
        )}

        <div className="grid grid-cols-2 gap-2">
          {done ? (
            <>
              <Button className="col-span-2 h-12 text-base" onClick={goNext} data-testid="next-puzzle">
                {nextLabel}
              </Button>
              {t.phase === "failed" && t.solution && (
                <Button variant="secondary" className="text-sm" onClick={t.playSolution} disabled={t.showingSolution}>
                  Показать решение
                </Button>
              )}
              <Link
                href={`/analysis?fen=${encodeURIComponent(t.position.fen)}`}
                className={cn(
                  "inline-flex h-11 items-center justify-center rounded-xl border border-line bg-card px-3 text-sm font-semibold text-ink hover:bg-brand-50",
                  t.phase === "solved" && "col-span-2",
                )}
              >
                Анализ
              </Link>
            </>
          ) : testMode ? (
            <Button
              variant="secondary"
              className="col-span-2 text-sm"
              onClick={() => void t.giveUp()}
              disabled={t.phase !== "solving"}
              data-testid="dont-know"
            >
              Не знаю
            </Button>
          ) : (
            <>
              <Button
                variant="secondary"
                className="text-sm"
                onClick={() => void t.hint()}
                disabled={t.phase !== "solving" || t.hintSquare !== null}
              >
                💡 Подсказка
              </Button>
              <Button
                variant="secondary"
                className="text-sm"
                onClick={() => void t.giveUp()}
                disabled={t.phase !== "solving"}
              >
                Сдаться
              </Button>
            </>
          )}
        </div>
        {extra}

        {!testMode && (
          <section className="rounded-2xl border border-line bg-card p-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted">Рейтинг задачи</span>
              <span className="font-semibold tabular-nums text-ink">{done || showThemes ? p.rating : "?"}</span>
            </div>
            <div className="mt-2">
              {done || showThemes ? (
                <div className="flex flex-wrap gap-1.5" data-testid="puzzle-themes">
                  {p.themes.map((th) => (
                    <Link
                      key={th}
                      href={`/puzzles/train?mode=theme&themes=${th}`}
                      className="rounded-full bg-paper px-2.5 py-0.5 text-xs text-ink hover:bg-brand-50"
                    >
                      {themeName(th)}
                    </Link>
                  ))}
                </div>
              ) : (
                <button
                  className="text-xs font-medium text-brand-600 hover:underline"
                  onClick={() => setShowThemes(true)}
                >
                  Показать темы (подскажет идею)
                </button>
              )}
            </div>
            {done && p.gameUrl && (
              <a
                href={p.gameUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-block text-xs text-muted hover:text-ink"
              >
                Партия на Lichess ↗
              </a>
            )}
          </section>
        )}
      </aside>
    </div>
  );
}

function RatingLine({ delta, after, rated }: { delta: number | null; after?: number; rated: boolean }) {
  if (delta === null || after === undefined) {
    return rated ? null : <p className="mt-1 text-sm text-muted">Рейтинг не изменился</p>;
  }
  return (
    <p className="mt-1 text-sm text-ink" data-testid="rating-change">
      Рейтинг {after}{" "}
      <span className={cn("font-semibold", delta >= 0 ? "text-brand-700" : "text-danger")}>
        {delta >= 0 ? `+${delta}` : `−${Math.abs(delta)}`}
      </span>
    </p>
  );
}
