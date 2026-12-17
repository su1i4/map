"use client";

import { useTranslations } from "next-intl";
import { Chess } from "chess.js";
import { useMemo, useState } from "react";
import type { LessonStep } from "@/entities/lesson/types";
import { playMoveSound } from "@/shared/lib/chess/sound";
import { Button } from "@/shared/ui/button";
import { ChessBoard } from "@/shared/ui/chess/chess-board";
import { BoardBox, SQUARE_COLORS, StepText } from "./common";

type Theory = Extract<LessonStep, { type: "theory" }>;
type Demo = Extract<LessonStep, { type: "demo" }>;

export function TheoryStep({ step }: { step: Theory }) {
  const highlights = Object.fromEntries((step.highlights ?? []).map((s) => [s, SQUARE_COLORS.note]));
  return (
    <div className="flex flex-col gap-4">
      {step.title && <h2 className="text-xl font-bold text-ink">{step.title}</h2>}
      <StepText>{step.text}</StepText>
      {step.fen && (
        <BoardBox>
          <ChessBoard
            fen={step.fen}
            movable="none"
            arrows={step.arrows}
            highlights={highlights}
            id="lesson-board"
          />
        </BoardBox>
      )}
    </div>
  );
}

export function DemoStep({ step }: { step: Demo }) {
  const t = useTranslations("learn");
  const [shown, setShown] = useState(0);
  const positions = useMemo(() => {
    const chess = new Chess(step.fen);
    const out: { fen: string; last: { from: string; to: string } | null; san: string | null }[] = [
      { fen: chess.fen(), last: null, san: null },
    ];
    for (const m of step.moves) {
      const mv = chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
      out.push({ fen: chess.fen(), last: { from: mv.from, to: mv.to }, san: mv.san });
    }
    return out;
  }, [step]);
  const cur = positions[shown];
  const comment = shown > 0 ? step.comments?.[shown - 1] : null;
  const go = (i: number) => {
    const next = Math.max(0, Math.min(positions.length - 1, i));
    if (next > shown) playMoveSound("move");
    setShown(next);
  };

  return (
    <div className="flex flex-col gap-4">
      {step.text && <StepText>{step.text}</StepText>}
      <BoardBox>
        <ChessBoard fen={cur.fen} movable="none" lastMove={cur.last} id="lesson-board" />
      </BoardBox>
      <div className="flex items-center justify-between gap-3">
        <Button variant="secondary" className="h-10 px-4" onClick={() => go(shown - 1)} disabled={shown === 0} aria-label={t("prevMove")}>
          ◀
        </Button>
        <div className="min-h-10 flex-1 text-center text-sm" data-testid="demo-comment">
          {cur.san && <span className="font-semibold text-ink">{cur.san}</span>}
          {comment && <span className="text-muted"> — {comment}</span>}
          {shown === 0 && <span className="text-muted">{t("pressPlay", { n: step.moves.length })}</span>}
        </div>
        <Button
          className="h-10 px-4"
          onClick={() => go(shown + 1)}
          disabled={shown === positions.length - 1}
          aria-label={t("nextMove")}
          data-testid="demo-next"
        >
          ▶
        </Button>
      </div>
    </div>
  );
}
