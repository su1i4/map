"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import type { StepAnswer } from "@/entities/lesson/types";
import { reviewsApi, type ReviewAnswerResult, type ReviewItem } from "@/entities/progress/api";
import { StepView } from "@/features/lesson-player";
import { ApiError } from "@/shared/api/errors";
import { useErrorText } from "@/shared/lib/messages";
import { ErrorAlert } from "@/shared/ui/alert";
import { ResultNote } from "./result-note";

interface Props {
  item: ReviewItem & { lessonStep: NonNullable<ReviewItem["lessonStep"]> };
  onDone: (correct: boolean) => void;
}

/** Задание из урока: засчитывается первая попытка, проверяет сервер. */
export function StepCard({ item, onDone }: Props) {
  const t = useTranslations("review");
  const errText = useErrorText();
  const ls = item.lessonStep;
  const [result, setResult] = useState<ReviewAnswerResult | null>(null);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onResult = (answer: StepAnswer) => {
    if (sent) return;
    setSent(true);
    reviewsApi
      .answer(item.id, { answer })
      .then((res) => {
        setResult(res);
        onDone(res.correct);
      })
      .catch((e) => {
        setSent(false);
        setError(e instanceof ApiError ? e.code : "UNKNOWN_ERROR");
      });
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
        {t("fromLesson")}
        <Link href={`/learn/${ls.lessonSlug}`} className="hover:text-ink hover:underline">
          {ls.lessonTitle}
        </Link>
      </p>
      <section className="rounded-2xl border border-line bg-card p-5" data-testid="lesson-step" data-step-type={ls.step.type}>
        <StepView step={ls.step} onResult={onResult} />
      </section>
      {error && <ErrorAlert>{errText(error)}</ErrorAlert>}
      {result && <ResultNote result={result} />}
    </div>
  );
}
