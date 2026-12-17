"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { cn } from "@/shared/lib/cn";

interface Props {
  sans: string[];
  /** Номер первого хода и кто ходит первым (для партий с позиции) */
  startMoveNumber?: number;
  startsWithBlack?: boolean;
  activeIndex?: number;
  onSelect?: (index: number) => void;
  /** Значок у хода (классификация) */
  marks?: (index: number) => React.ReactNode;
  className?: string;
}

/** Простой список ходов в две колонки (без вариантов). */
export function MoveList({
  sans,
  startMoveNumber = 1,
  startsWithBlack = false,
  activeIndex,
  onSelect,
  marks,
  className,
}: Props) {
  const t = useTranslations("analysis");
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [sans.length]);

  const offset = startsWithBlack ? 1 : 0;
  const rows: { number: number; white?: number; black?: number }[] = [];
  sans.forEach((_, i) => {
    const half = i + offset;
    const number = startMoveNumber + Math.floor(half / 2);
    if (half % 2 === 0) rows.push({ number, white: i });
    else {
      const last = rows[rows.length - 1];
      if (last && last.number === number) last.black = i;
      else rows.push({ number, black: i });
    }
  });

  const cell = (i: number | undefined) => {
    if (i === undefined) return <span className="px-2 text-muted">…</span>;
    return (
      <button
        type="button"
        onClick={() => onSelect?.(i)}
        disabled={!onSelect}
        className={cn(
          "flex items-center gap-1 rounded-md px-2 py-1 text-left font-medium",
          onSelect && "hover:bg-brand-50",
          activeIndex === i && "bg-brand-600 text-white hover:bg-brand-600",
        )}
      >
        {sans[i]}
        {marks?.(i)}
      </button>
    );
  };

  return (
    <div className={cn("overflow-y-auto text-sm", className)} data-testid="move-list">
      {rows.length === 0 ? (
        <p className="px-2 py-3 text-muted">{t("noMoves")}</p>
      ) : (
        <ol className="grid grid-cols-[2.5rem_1fr_1fr] gap-y-0.5">
          {rows.map((r) => (
            <li key={r.number} className="contents">
              <span className="py-1 pl-2 text-muted tabular-nums">{r.number}.</span>
              {cell(r.white)}
              {r.black !== undefined ? cell(r.black) : <span />}
            </li>
          ))}
        </ol>
      )}
      <div ref={endRef} />
    </div>
  );
}
