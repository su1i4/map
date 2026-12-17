import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import type { StepAnswer } from "@/entities/lesson/types";

export interface StepProps<S> {
  step: S;
  /** Сообщить результат. Плеер запоминает первую попытку (для «доиграй» — первую успешную). */
  onResult: (answer: StepAnswer, correct: boolean) => void;
}

/** Текст урока: абзацы по пустой строке, переносы строк сохраняются. */
export function StepText({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-2 text-[15px] leading-relaxed text-ink", className)}>
      {children.split(/\n{2,}/).map((p, i) => (
        <p key={i} className="whitespace-pre-line">
          {p}
        </p>
      ))}
    </div>
  );
}

export function Feedback({ ok, children }: { ok: boolean; children?: ReactNode }) {
  const t = useTranslations("learn");
  return (
    <div
      role="status"
      data-testid="step-feedback"
      data-ok={ok}
      className={cn(
        "rounded-xl px-4 py-3 text-sm",
        ok ? "bg-brand-50 text-brand-700" : "bg-danger-bg text-danger",
      )}
    >
      <p className="font-semibold">{ok ? t("correct") : t("notQuite")}</p>
      {children && <div className="mt-1 text-ink">{children}</div>}
    </div>
  );
}

export function BoardBox({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-[min(520px,calc(100dvh-260px))] min-w-[260px]">{children}</div>;
}

export const SQUARE_COLORS = {
  selected: "rgba(37, 99, 235, 0.5)",
  correct: "rgba(47, 122, 74, 0.6)",
  missing: "rgba(199, 154, 58, 0.75)",
  wrong: "rgba(220, 38, 38, 0.55)",
  note: "rgba(199, 154, 58, 0.5)",
};
