"use client";

import { useTranslations } from "next-intl";
import { defaultPieces } from "react-chessboard";

const PIECES = ["q", "r", "b", "n"] as const;

interface Props {
  color: "w" | "b";
  onPick: (piece: "q" | "r" | "b" | "n") => void;
  onCancel: () => void;
}

export function PromotionPicker({ color, onPick, onCancel }: Props) {
  const t = useTranslations("analysis");
  return (
    <div
      className="absolute inset-0 z-20 grid place-items-center bg-black/40 backdrop-blur-[1px]"
      onClick={onCancel}
      role="dialog"
      aria-label={t("promoteTo")}
    >
      <div
        className="flex gap-2 rounded-2xl bg-card p-3 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {PIECES.map((p) => {
          const render = defaultPieces[`${color}${p.toUpperCase()}`];
          return (
            <button
              key={p}
              type="button"
              onClick={() => onPick(p)}
              className="grid size-16 place-items-center rounded-xl border border-line hover:bg-brand-50 sm:size-20"
              aria-label={t(`piece.${p}`)}
              title={t(`piece.${p}`)}
            >
              <span className="block size-12 sm:size-16">{render?.()}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
