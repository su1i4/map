"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { learnApi } from "@/entities/lesson/api";
import { notifyProgress } from "@/entities/progress/api";
import {
  INTERACTIVE,
  type CompleteResult,
  type LessonStep,
  type StepAnswer,
} from "@/entities/lesson/types";
import { ApiError } from "@/shared/api/errors";
import { playMoveSound } from "@/shared/lib/chess/sound";
import { cn } from "@/shared/lib/cn";
import { useErrorText } from "@/shared/lib/messages";
import { Button } from "@/shared/ui/button";
import { ErrorAlert } from "@/shared/ui/alert";
import { ChoiceStep, ClickSquaresStep, PlacePieceStep } from "./steps/choice-squares";
import { FindMoveStep } from "./steps/find-move";
import { PlayOutStep } from "./steps/play-out";
import { DemoStep, TheoryStep } from "./steps/theory-demo";

export interface PlayerLesson {
  slug: string;
  title: string;
  steps: LessonStep[];
  xp: number;
  startStep?: number;
  nextLesson?: { slug: string; title: string } | null;
}

interface Props {
  lesson: PlayerLesson;
  /** preview — для админки: без сохранения прогресса и без начисления XP */
  mode?: "live" | "preview";
  onExit?: () => void;
  /** Кнопки в шапке урока (например, «В избранное») */
  headerExtra?: ReactNode;
}

interface StepResult {
  answer: StepAnswer;
  correct: boolean;
}

export function LessonPlayer({ lesson, mode = "live", onExit, headerExtra }: Props) {
  const total = lesson.steps.length;
  const [index, setIndex] = useState(Math.min(lesson.startStep ?? 0, total - 1));
  const [results, setResults] = useState<(StepResult | null)[]>(() => lesson.steps.map(() => null));
  const [finished, setFinished] = useState<CompleteResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = useTranslations("learn");
  const errText = useErrorText();
  // ключ перемонтирует шаг при «пройти заново»
  const [round, setRound] = useState(0);

  const step = lesson.steps[index];
  const interactive = INTERACTIVE.includes(step.type);
  const canGoNext = !interactive || results[index] !== null;

  // Запоминаем, где остановились
  const lastSaved = useRef(-1);
  useEffect(() => {
    if (mode !== "live" || lastSaved.current === index) return;
    lastSaved.current = index;
    void learnApi.saveProgress(lesson.slug, index).catch(() => undefined);
  }, [index, lesson.slug, mode]);

  const onResult = useCallback(
    (answer: StepAnswer, correct: boolean) => {
      setResults((rs) => {
        const prev = rs[index];
        // засчитываем первую попытку; для «доиграй» — первую успешную
        if (prev && !(step.type === "playOut" && correct && !prev.correct)) return rs;
        const next = [...rs];
        next[index] = { answer, correct };
        return next;
      });
    },
    [index, step.type],
  );

  const finish = async () => {
    const answers = results.map((r) => r?.answer ?? null);
    if (mode === "preview") {
      const graded = lesson.steps.map((s, i) => (INTERACTIVE.includes(s.type) ? (results[i]?.correct ?? false) : null));
      const items = graded.filter((g) => g !== null);
      const correct = items.filter(Boolean).length;
      const score = items.length ? Math.round((correct / items.length) * 100) : 100;
      setFinished({ passed: score >= 70, score, correct, total: items.length, perStep: graded, xpGained: 0, xp: 0 });
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await learnApi.complete(lesson.slug, answers);
      setFinished(res);
      notifyProgress();
      playMoveSound(res.passed ? "end" : "move");
    } catch (e) {
      setError(e instanceof ApiError ? e.code : "UNKNOWN_ERROR");
    } finally {
      setSubmitting(false);
    }
  };

  const restart = () => {
    setResults(lesson.steps.map(() => null));
    setFinished(null);
    setIndex(0);
    setRound((r) => r + 1);
  };

  if (finished) {
    return (
      <ResultScreen
        result={finished}
        lesson={lesson}
        mode={mode}
        onRestart={restart}
        onExit={onExit}
      />
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div className="flex items-center gap-3">
        {mode === "live" ? (
          <Link href="/learn" className="text-sm font-medium text-muted hover:text-ink" aria-label={t("toMap")}>
            ✕
          </Link>
        ) : (
          <button className="text-sm font-medium text-muted hover:text-ink" onClick={onExit} aria-label={t("closePreview")}>
            ✕
          </button>
        )}
        <div
          className="h-2.5 flex-1 overflow-hidden rounded-full bg-line"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={index + 1}
        >
          <div
            className="h-full rounded-full bg-brand-600 transition-[width] duration-300"
            style={{ width: `${((index + (canGoNext ? 1 : 0.5)) / total) * 100}%` }}
          />
        </div>
        <span className="text-sm tabular-nums text-muted" data-testid="step-counter">
          {index + 1}/{total}
        </span>
        {headerExtra}
      </div>

      <h1 className="text-sm font-semibold uppercase tracking-wide text-muted">{lesson.title}</h1>

      <section className="rounded-2xl border border-line bg-card p-5" data-testid="lesson-step" data-step-type={step.type}>
        <StepView key={`${round}-${index}`} step={step} onResult={onResult} />
      </section>

      {error && <ErrorAlert>{errText(error)}</ErrorAlert>}

      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0}>
          {t("back")}
        </Button>
        {index < total - 1 ? (
          <Button onClick={() => setIndex((i) => i + 1)} disabled={!canGoNext} data-testid="next-step">
            {t("next")}
          </Button>
        ) : (
          <Button onClick={() => void finish()} disabled={!canGoNext} loading={submitting} data-testid="finish-lesson">
            {t("finish")}
          </Button>
        )}
      </div>
      {interactive && !canGoNext && (
        <p className="-mt-2 text-right text-xs text-muted">{t("doTask")}</p>
      )}
    </div>
  );
}

export function StepView({ step, onResult }: { step: LessonStep; onResult: (a: StepAnswer, ok: boolean) => void }) {
  switch (step.type) {
    case "theory":
      return <TheoryStep step={step} />;
    case "demo":
      return <DemoStep step={step} />;
    case "findMove":
      return <FindMoveStep step={step} onResult={onResult} />;
    case "choice":
      return <ChoiceStep step={step} onResult={onResult} />;
    case "clickSquares":
      return <ClickSquaresStep step={step} onResult={onResult} />;
    case "placePiece":
      return <PlacePieceStep step={step} onResult={onResult} />;
    case "playOut":
      return <PlayOutStep step={step} onResult={onResult} />;
  }
}

function ResultScreen({
  result,
  lesson,
  mode,
  onRestart,
  onExit,
}: {
  result: CompleteResult;
  lesson: PlayerLesson;
  mode: "live" | "preview";
  onRestart: () => void;
  onExit?: () => void;
}) {
  const t = useTranslations("learn");
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-10 text-center" data-testid="lesson-result">
      <div className="text-6xl" aria-hidden>
        {result.passed ? "🏆" : "📚"}
      </div>
      <h1 className="text-2xl font-bold text-ink">{result.passed ? t("passed") : t("almost")}</h1>
      <p className="text-muted">
        {t("score", { correct: result.correct, total: result.total })}
        <span className={cn("font-semibold", result.passed ? "text-brand-700" : "text-danger")}>{result.score}%</span>
        {!result.passed && t("need70")}
      </p>
      {mode === "live" && result.correct < result.total && (
        <p className="text-sm text-muted" data-testid="mistakes-to-review">
          {t.rich("mistakesToReview", {
            link: (chunks) => (
              <Link href="/review" className="font-semibold text-brand-600 hover:underline">
                {chunks}
              </Link>
            ),
          })}
        </p>
      )}
      {result.xpGained > 0 && (
        <p className="rounded-full bg-gold/20 px-4 py-1 text-sm font-semibold text-ink" data-testid="xp-gained">
          {t("xpGained", { gained: result.xpGained, total: result.xp })}
        </p>
      )}
      <div className="mt-2 flex w-full flex-col gap-2">
        {mode === "live" && result.passed && lesson.nextLesson && (
          <Link
            href={`/learn/${lesson.nextLesson.slug}`}
            className="inline-flex h-12 items-center justify-center rounded-xl bg-brand-600 font-semibold text-white hover:bg-brand-700"
          >
            {t("nextLessonTitle", { title: lesson.nextLesson.title })}
          </Link>
        )}
        <Button variant={result.passed ? "secondary" : "primary"} className="h-12" onClick={onRestart}>
          {t("retry")}
        </Button>
        {mode === "live" ? (
          <Link href="/learn" className="inline-flex h-12 items-center justify-center rounded-xl text-sm font-semibold text-muted hover:text-ink">
            {t("toMap")}
          </Link>
        ) : (
          <Button variant="ghost" onClick={onExit}>
            {t("closePreview")}
          </Button>
        )}
      </div>
    </div>
  );
}
