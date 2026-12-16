import type { ReactNode } from "react";
import type { ReviewAnswerResult } from "@/entities/progress/api";
import { cn } from "@/shared/lib/cn";

/** Итог ответа: верно/нет и когда карточка вернётся. */
export function ResultNote({ result, children }: { result: ReviewAnswerResult; children?: ReactNode }) {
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
        {result.correct ? "✓ Верно" : "✕ Не то"}
      </p>
      {children && <p className="mt-1 text-ink">{children}</p>}
      <p className="mt-2 text-muted">{nextText(result)}</p>
    </div>
  );
}

export function nextText(r: { status: string; intervalDays: number }): string {
  if (r.status === "mastered") return "Выучено — больше не повторяем";
  if (r.intervalDays === 0) return "Повторим ещё раз сегодня";
  return `Следующий повтор через ${r.intervalDays} ${plural(r.intervalDays, "день", "дня", "дней")}`;
}

export function plural(n: number, one: string, few: string, many: string): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
