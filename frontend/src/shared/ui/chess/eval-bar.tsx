import { useTranslations } from "next-intl";
import { cn } from "@/shared/lib/cn";

interface EvalBarProps {
  /** Шансы белых 0..100 */
  whiteWin: number;
  label: string;
  orientation?: "white" | "black";
  className?: string;
}

/** Вертикальная шкала оценки: белая часть — шансы белых. */
export function EvalBar({ whiteWin, label, orientation = "white", className }: EvalBarProps) {
  const t = useTranslations("analysis");
  const white = Math.min(100, Math.max(0, whiteWin));
  const flipped = orientation === "black";
  const whiteAhead = white >= 50;
  // Подпись — на стороне того, кто впереди; белая зона внизу, а при перевёрнутой доске — вверху.
  const labelAtBottom = whiteAhead !== flipped;
  return (
    <div
      className={cn(
        "relative w-6 overflow-hidden rounded-lg bg-[#3a3a3a] ring-1 ring-black/10 sm:w-7",
        className,
      )}
      role="meter"
      aria-label={t("evalBar")}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(white)}
      aria-valuetext={label}
    >
      <div
        className={cn(
          "absolute inset-x-0 bg-[#f4f1e8] transition-[height] duration-300 ease-out",
          flipped ? "top-0" : "bottom-0",
        )}
        style={{ height: `${white}%` }}
      />
      <span
        className={cn(
          "absolute inset-x-0 text-center text-[10px] font-bold leading-none",
          labelAtBottom ? "bottom-1.5" : "top-1.5",
          whiteAhead ? "text-ink" : "text-white",
        )}
      >
        {label}
      </span>
    </div>
  );
}
