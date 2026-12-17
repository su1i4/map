"use client";

import { useTranslations } from "next-intl";
import { MATE_CP } from "@/shared/lib/chess/eval";

interface Props {
  /** Оценка после каждого хода (белые, сантипешки) */
  evals: number[];
  activeIndex: number | null;
  onSelect: (index: number) => void;
}

const W = 600;
const H = 120;
const CAP = 1000;

/** График оценки по ходам: выше середины — перевес белых. */
export function EvalGraph({ evals, activeIndex, onSelect }: Props) {
  const t = useTranslations("analysis");
  if (evals.length === 0) return null;
  const y = (cp: number) => {
    const v = Math.abs(cp) >= MATE_CP - 100 ? Math.sign(cp) * CAP : Math.max(-CAP, Math.min(CAP, cp));
    return H / 2 - (v / CAP) * (H / 2 - 4);
  };
  const step = evals.length > 1 ? W / (evals.length - 1) : W;
  const points = evals.map((cp, i) => [i * step, y(cp)] as const);
  const line = points.map(([x, py]) => `${x.toFixed(1)},${py.toFixed(1)}`).join(" ");
  const area = `0,${H} ${line} ${W},${H}`;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-28 w-full cursor-pointer rounded-xl bg-[#3a3a3a]"
      preserveAspectRatio="none"
      role="img"
      aria-label={t("evalGraph")}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const ratio = (e.clientX - rect.left) / rect.width;
        onSelect(Math.max(0, Math.min(evals.length - 1, Math.round(ratio * (evals.length - 1)))));
      }}
    >
      <polygon points={area} fill="#f4f1e8" />
      <line x1="0" y1={H / 2} x2={W} y2={H / 2} stroke="#c79a3a" strokeWidth="1" strokeDasharray="4 4" />
      {activeIndex !== null && points[activeIndex] && (
        <line
          x1={points[activeIndex][0]}
          x2={points[activeIndex][0]}
          y1="0"
          y2={H}
          stroke="#2f7a4a"
          strokeWidth="3"
        />
      )}
    </svg>
  );
}
