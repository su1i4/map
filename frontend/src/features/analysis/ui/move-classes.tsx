import { useTranslations } from "next-intl";
import type { MoveClass } from "@/shared/lib/chess/eval";
import { cn } from "@/shared/lib/cn";

export const CLASS_META: Record<MoveClass, { short: string; color: string }> = {
  best: { short: "★", color: "bg-brand-600 text-white" },
  excellent: { short: "!", color: "bg-brand-500 text-white" },
  good: { short: "✓", color: "bg-brand-100 text-brand-700" },
  book: { short: "📖", color: "bg-paper text-muted" },
  inaccuracy: { short: "?!", color: "bg-amber-400 text-ink" },
  mistake: { short: "?", color: "bg-orange-500 text-white" },
  blunder: { short: "??", color: "bg-danger text-white" },
};

export function ClassBadge({ cls, className }: { cls: MoveClass; className?: string }) {
  const t = useTranslations("analysis");
  const meta = CLASS_META[cls];
  return (
    <span
      title={t(`cls.${cls}`)}
      aria-label={t(`cls.${cls}`)}
      className={cn(
        "inline-grid min-w-5 place-items-center rounded-full px-1 text-[10px] font-bold leading-5",
        meta.color,
        className,
      )}
    >
      {meta.short}
    </span>
  );
}
