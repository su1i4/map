"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { LessonStep } from "@/entities/lesson/types";
import { putPiece } from "@/shared/lib/chess/placement";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/button";
import { ChessBoard } from "@/shared/ui/chess/chess-board";
import { BoardBox, Feedback, SQUARE_COLORS, StepText, type StepProps } from "./common";

type Choice = Extract<LessonStep, { type: "choice" }>;
type ClickSquares = Extract<LessonStep, { type: "clickSquares" }>;
type PlacePiece = Extract<LessonStep, { type: "placePiece" }>;

const PIECES = ["K", "Q", "R", "B", "N", "P"] as const;
const isPiece = (p: string): p is (typeof PIECES)[number] => (PIECES as readonly string[]).includes(p);

export function ChoiceStep({ step, onResult }: StepProps<Choice>) {
  const [picked, setPicked] = useState<number | null>(null);
  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    onResult({ option: i }, i === step.correct);
  };
  return (
    <div className="flex flex-col gap-4">
      <StepText className="text-lg font-semibold">{step.question}</StepText>
      {step.fen && (
        <BoardBox>
          <ChessBoard fen={step.fen} movable="none" id="lesson-board" />
        </BoardBox>
      )}
      <div className="flex flex-col gap-2" role="radiogroup">
        {step.options.map((o, i) => {
          const isPicked = picked === i;
          const isCorrect = i === step.correct;
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={isPicked}
              onClick={() => pick(i)}
              disabled={picked !== null}
              data-testid="choice-option"
              className={cn(
                "rounded-xl border px-4 py-3 text-left text-[15px] font-medium transition-colors",
                picked === null && "border-line bg-card hover:border-brand-500 hover:bg-brand-50",
                picked !== null && isCorrect && "border-brand-500 bg-brand-50 text-brand-700",
                picked !== null && isPicked && !isCorrect && "border-danger/40 bg-danger-bg text-danger",
                picked !== null && !isPicked && !isCorrect && "border-line bg-card opacity-60",
              )}
            >
              {o}
            </button>
          );
        })}
      </div>
      {picked !== null && <Feedback ok={picked === step.correct}>{step.explanation}</Feedback>}
    </div>
  );
}

export function ClickSquaresStep({ step, onResult }: StepProps<ClickSquares>) {
  const t = useTranslations("learn");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [checked, setChecked] = useState<null | { ok: boolean; missing: string[]; extra: string[] }>(null);
  const [reported, setReported] = useState(false);

  const toggle = (sq: string) => {
    if (checked?.ok) return;
    setChecked(null);
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(sq)) n.delete(sq);
      else n.add(sq);
      return n;
    });
  };
  const check = () => {
    const missing = step.squares.filter((s) => !selected.has(s));
    const extra = [...selected].filter((s) => !step.squares.includes(s));
    const ok = missing.length === 0 && extra.length === 0;
    setChecked({ ok, missing, extra });
    if (!reported) {
      setReported(true);
      onResult({ squares: [...selected] }, ok);
    }
  };

  const highlights: Record<string, string> = {};
  for (const s of selected) highlights[s] = SQUARE_COLORS.selected;
  if (checked && !checked.ok) {
    for (const s of checked.missing) highlights[s] = SQUARE_COLORS.missing;
    for (const s of checked.extra) highlights[s] = SQUARE_COLORS.wrong;
  }

  return (
    <div className="flex flex-col gap-4">
      <StepText>{step.text}</StepText>
      <BoardBox>
        <ChessBoard fen={step.fen} movable="none" highlights={highlights} onSquareClick={toggle} id="lesson-board" />
      </BoardBox>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-muted" data-testid="selected-count">
          {t("marked", { n: selected.size })}
        </span>
        {!checked?.ok && (
          <Button onClick={check} disabled={selected.size === 0} className="h-10 text-sm" data-testid="check-squares">
            {t("check")}
          </Button>
        )}
      </div>
      {checked && (
        <Feedback ok={checked.ok}>
          {checked.ok
            ? step.explanation
            : t("squaresWrong", { missing: checked.missing.length, extra: checked.extra.length })}
        </Feedback>
      )}
    </div>
  );
}

export function PlacePieceStep({ step, onResult }: StepProps<PlacePiece>) {
  const t = useTranslations("learn");
  const [square, setSquare] = useState<string | null>(null);
  const [reported, setReported] = useState(false);
  const ok = square !== null && step.squares.includes(square);

  const place = (sq: string) => {
    if (ok) return;
    if (step.fen.split(" ")[0] && occupied(step.fen, sq)) return;
    setSquare(sq);
    const correct = step.squares.includes(sq);
    if (!reported) {
      setReported(true);
      onResult({ square: sq }, correct);
    }
  };

  const fen = square ? putPiece(step.fen, square, step.piece) : step.fen;
  const highlights: Record<string, string> = {};
  if (square) highlights[square] = ok ? SQUARE_COLORS.correct : SQUARE_COLORS.wrong;

  return (
    <div className="flex flex-col gap-4">
      <StepText>{step.text}</StepText>
      <p className="text-sm text-muted">
        {t("placeHint", {
          color: step.piece[0],
          piece: isPiece(step.piece[1]) ? t(`piece.${step.piece[1]}`) : t("pieceFallback"),
        })}
      </p>
      <BoardBox>
        <ChessBoard fen={fen} movable="none" highlights={highlights} onSquareClick={place} id="lesson-board" />
      </BoardBox>
      {square && (
        <Feedback ok={ok}>
          {ok
            ? step.explanation ?? (step.squares.length > 1 ? t("otherSquares", { list: step.squares.join(", ") }) : null)
            : t("notHere")}
        </Feedback>
      )}
    </div>
  );
}

function occupied(fen: string, square: string): boolean {
  const rows = fen.split(" ")[0].split("/");
  const rank = Number(square[1]);
  const file = square.charCodeAt(0) - 97;
  let col = 0;
  for (const ch of rows[8 - rank] ?? "") {
    if (/\d/.test(ch)) col += Number(ch);
    else {
      if (col === file) return true;
      col++;
    }
  }
  return false;
}
