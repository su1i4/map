"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { reviewsApi, type ReviewItem } from "@/entities/progress/api";
import { TrainerView, usePuzzleTrainer } from "@/features/puzzle-trainer";

interface Props {
  item: ReviewItem & { puzzle: NonNullable<ReviewItem["puzzle"]> };
  onDone: (correct: boolean) => void;
  onNext: () => void;
  nextLabel: string;
}

/** Задача из повторения: обычный тренажёр (пошаговая проверка на сервере), без рейтинга. */
export function PuzzleCard({ item, onDone, onNext, nextLabel }: Props) {
  const tr = useTranslations("review");
  const puzzleId = item.puzzle.puzzleId;
  const t = usePuzzleTrainer({ kind: "custom", key: item.id }, () => reviewsApi.startPuzzle(puzzleId));
  const reported = useRef(false);
  const { phase } = t;
  useEffect(() => {
    if (reported.current) return;
    if (phase === "solved" || phase === "failed") {
      reported.current = true;
      onDone(phase === "solved");
    }
  }, [phase, onDone]);

  return (
    <TrainerView
      t={t}
      title={tr("title")}
      backHref="/review"
      onNext={onNext}
      nextLabel={nextLabel}
      emptyView={
        <div className="py-10 text-center text-muted">
          <p>{tr("cantRepeat")}</p>
          <button className="mt-3 font-semibold text-brand-600 hover:underline" onClick={onNext}>
            {nextLabel}
          </button>
        </div>
      }
    />
  );
}
