import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { ReviewAnswerResult } from "@/entities/progress/api";
import { cn } from "@/shared/lib/cn";

/** Итог ответа: верно/нет и когда карточка вернётся. */
export function ResultNote({ result, children }: { result: ReviewAnswerResult; children?: ReactNode }) {
  const t = useTranslations("review");
  const nextText = useNextText();
  return (
    <div
      role="status"
      data-testid="review-result"
      data-correct={result.correct ? "1" : "0"}
      className={cn(
        "rounded-2xl border p-4 text-sm",
        result.correct ? "border-brand-500/40 bg-brand-50" : "border-danger/20 bg-danger-bg",
      )}
    >
      <p className={cn("text-lg font-bold", result.correct ? "text-brand-700" : "text-danger")}>
        {result.correct ? t("correct") : t("wrong")}
      </p>
      {children && <p className="mt-1 text-ink">{children}</p>}
      <p className="mt-2 text-muted">{nextText(result)}</p>
    </div>
  );
}

/** «Когда вернётся карточка» на текущем языке. */
export function useNextText(): (r: { status: string; intervalDays: number }) => string {
  const t = useTranslations("review");
  return (r) => {
    if (r.status === "mastered") return t("mastered");
    if (r.intervalDays === 0) return t("today");
    return t("nextIn", { n: r.intervalDays });
  };
}
