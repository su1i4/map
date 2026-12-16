import type { MoveClass } from "@/shared/lib/chess/eval";
import { cn } from "@/shared/lib/cn";

export const CLASS_META: Record<MoveClass, { label: string; short: string; color: string }> = {
  best: { label: "Лучший", short: "★", color: "bg-brand-600 text-white" },
  excellent: { label: "Отличный", short: "!", color: "bg-brand-500 text-white" },
  good: { label: "Хороший", short: "✓", color: "bg-brand-100 text-brand-700" },
  book: { label: "Теория", short: "📖", color: "bg-paper text-muted" },
  inaccuracy: { label: "Неточность", short: "?!", color: "bg-amber-400 text-ink" },
  mistake: { label: "Ошибка", short: "?", color: "bg-orange-500 text-white" },
  blunder: { label: "Зевок", short: "??", color: "bg-danger text-white" },
};

export function ClassBadge({ cls, className }: { cls: MoveClass; className?: string }) {
  const meta = CLASS_META[cls];
  return (
    <span
      title={meta.label}
      aria-label={meta.label}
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
