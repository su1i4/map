"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { notifyProgress, reviewsApi, type ReviewItem, type ReviewSummary } from "@/entities/progress/api";
import { ApiError } from "@/shared/api/errors";
import { useErrorText } from "@/shared/lib/messages";
import { Button } from "@/shared/ui/button";
import { ErrorAlert } from "@/shared/ui/alert";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";
import { GameMoveCard } from "./game-move-card";
import { PuzzleCard } from "./puzzle-card";
import { StepCard } from "./step-card";
import { WithEngine } from "./with-engine";

const BATCH = 20;

type Queue = ReviewSummary & { items: ReviewItem[] };

export function ReviewSession() {
  const t = useTranslations("review");
  const tc = useTranslations("common");
  const errText = useErrorText();
  const [queue, setQueue] = useState<Queue | null>(null);
  const [index, setIndex] = useState(0);
  const [answered, setAnswered] = useState<boolean[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [round, setRound] = useState(0);

  const load = useCallback(async () => {
    setError(null);
    try {
      const q = await reviewsApi.queue(BATCH);
      setQueue(q);
      setIndex(0);
      setAnswered([]);
      setRound((r) => r + 1);
    } catch (e) {
      setError(e instanceof ApiError ? e.code : "UNKNOWN_ERROR");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const onDone = useCallback(
    (correct: boolean) => {
      setAnswered((a) => {
        const next = [...a];
        next[index] = correct;
        return next;
      });
      notifyProgress();
    },
    [index],
  );

  const removeCurrent = async () => {
    if (!queue) return;
    const item = queue.items[index];
    try {
      await reviewsApi.remove(item.id);
      setQueue({ ...queue, items: queue.items.filter((x) => x.id !== item.id) });
      setAnswered((a) => a.filter((_, i) => i !== index));
    } catch (e) {
      setError(e instanceof ApiError ? e.code : "UNKNOWN_ERROR");
    }
  };

  if (error && !queue) {
    return (
      <div className="mx-auto max-w-md py-10">
        <ErrorAlert>{errText(error)}</ErrorAlert>
        <Button className="mt-4" onClick={() => void load()}>
          {tc("retry")}
        </Button>
      </div>
    );
  }
  if (!queue) return <FullScreenLoader />;

  const total = queue.items.length;
  if (total === 0 || index >= total) {
    return <SessionEnd queue={queue} answered={answered} onMore={() => void load()} />;
  }

  const item = queue.items[index];
  const done = answered[index] !== undefined;
  const isLast = index === total - 1;
  const next = () => setIndex((i) => i + 1);
  const nextLabel = isLast ? t("finish") : t("next");
  const needsEngine = queue.items.some((i) => i.kind === "game_move");

  const card = (engine: Parameters<typeof GameMoveCard>[0]["engine"], engineReady: boolean) => {
    const key = `${round}-${item.id}`;
    if (item.kind === "puzzle" && item.puzzle) {
      return <PuzzleCard key={key} item={{ ...item, puzzle: item.puzzle }} onDone={onDone} onNext={next} nextLabel={nextLabel} />;
    }
    if (item.kind === "lesson_step" && item.lessonStep) {
      return <StepCard key={key} item={{ ...item, lessonStep: item.lessonStep }} onDone={onDone} />;
    }
    if (item.kind === "game_move" && item.gameMove) {
      return (
        <GameMoveCard
          key={key}
          item={{ ...item, gameMove: item.gameMove }}
          engine={engine}
          engineReady={engineReady}
          onDone={onDone}
        />
      );
    }
    return null;
  };

  return (
    <div className="flex flex-col gap-5" data-testid="review-session">
      <div className="flex items-center gap-3">
        <Link href="/progress" className="text-sm font-medium text-muted hover:text-ink" aria-label={t("exit")}>
          ✕
        </Link>
        <div
          className="h-2.5 flex-1 overflow-hidden rounded-full bg-line"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={index + (done ? 1 : 0)}
        >
          <div
            className="h-full rounded-full bg-brand-600 transition-[width] duration-300"
            style={{ width: `${((index + (done ? 1 : 0)) / total) * 100}%` }}
          />
        </div>
        <span className="text-sm tabular-nums text-muted" data-testid="review-counter">
          {index + 1}/{total}
        </span>
      </div>

      {needsEngine ? <WithEngine>{(engine, status) => card(engine, status === "ready")}</WithEngine> : card(null, false)}

      {error && <ErrorAlert>{errText(error)}</ErrorAlert>}

      {item.kind !== "puzzle" && (
        <div className="flex items-center justify-between gap-3">
          <Button variant="ghost" className="text-sm" onClick={() => void removeCurrent()} disabled={done}>
            {t("remove")}
          </Button>
          <Button onClick={next} disabled={!done} data-testid="review-next">
            {nextLabel}
          </Button>
        </div>
      )}
      {item.kind === "puzzle" && !done && (
        <div className="flex justify-start">
          <Button variant="ghost" className="text-sm" onClick={() => void removeCurrent()}>
            {t("remove")}
          </Button>
        </div>
      )}
    </div>
  );
}

function SessionEnd({ queue, answered, onMore }: { queue: Queue; answered: boolean[]; onMore: () => void }) {
  const t = useTranslations("review");
  const done = answered.filter((a) => a !== undefined).length;
  const correct = answered.filter(Boolean).length;
  const nothing = queue.items.length === 0;
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-12 text-center" data-testid="review-end">
      <div className="text-6xl" aria-hidden>
        {nothing ? "🎉" : "🔁"}
      </div>
      <h1 className="text-2xl font-bold text-ink">{nothing ? t("nothingTitle") : t("doneTitle")}</h1>
      {nothing ? (
        <p className="text-muted">
          {t("nothingText")}
          {queue.dueWithinDay > 0 &&
            t("comingBack", { n: queue.dueWithinDay })}
        </p>
      ) : (
        <p className="text-muted">
          {t("doneText", { correct, done })}
        </p>
      )}
      <p className="text-sm text-muted">
        {t("counts", { active: queue.active, mastered: queue.mastered })}
      </p>
      <div className="mt-2 flex w-full flex-col gap-2">
        {!nothing && (
          <Button className="h-12" onClick={onMore} data-testid="review-more">
            {t("checkMore")}
          </Button>
        )}
        <Link
          href="/progress"
          className="inline-flex h-12 items-center justify-center rounded-xl border border-line bg-card font-semibold text-ink hover:bg-brand-50"
        >
          {t("toProgress")}
        </Link>
      </div>
    </div>
  );
}
