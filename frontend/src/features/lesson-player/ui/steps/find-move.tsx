"use client";

import { useTranslations } from "next-intl";
import { Chess } from "chess.js";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LessonStep } from "@/entities/lesson/types";
import { playMoveSound, soundForSan } from "@/shared/lib/chess/sound";
import { Button } from "@/shared/ui/button";
import { ChessBoard, type BoardMove } from "@/shared/ui/chess/chess-board";
import { BoardBox, Feedback, SQUARE_COLORS, StepText, type StepProps } from "./common";

type FindMove = Extract<LessonStep, { type: "findMove" }>;

export function FindMoveStep({ step, onResult }: StepProps<FindMove>) {
  const t = useTranslations("learn");
  const [moves, setMoves] = useState<string[]>([]);
  const [status, setStatus] = useState<"solving" | "wrong" | "solved" | "replying">("solving");
  const [wrong, setWrong] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const reported = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const solverColor = step.fen.split(" ")[1] === "b" ? "b" : "w";
  const position = useMemo(() => {
    const chess = new Chess(step.fen);
    let last: { from: string; to: string } | null = null;
    for (const m of moves) {
      const mv = chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
      last = { from: mv.from, to: mv.to };
    }
    return { fen: chess.fen(), last };
  }, [step.fen, moves]);

  const report = (answer: string[], ok: boolean) => {
    if (reported.current) return;
    reported.current = true;
    onResult({ moves: answer }, ok);
  };

  const onMove = (m: BoardMove): boolean => {
    if (status !== "solving") return false;
    const uci = m.from + m.to + (m.promotion ?? "");
    const k = moves.length; // индекс в solution
    const chess = new Chess(position.fen);
    let san: string;
    try {
      san = chess.move({ from: m.from, to: m.to, promotion: m.promotion }).san;
    } catch {
      return false;
    }
    const mate = chess.isCheckmate();
    const solverMoves = [...moves.filter((_, i) => i % 2 === 0), uci];
    if (uci !== step.solution[k] && !mate) {
      playMoveSound("move");
      setWrong(uci);
      setMoves([...moves, uci]);
      setStatus("wrong");
      report(solverMoves, false);
      return true;
    }
    playMoveSound(soundForSan(san, mate));
    const next = [...moves, uci];
    setMoves(next);
    const reply = step.solution[k + 1];
    if (mate || !reply) {
      setStatus("solved");
      report(solverMoves, true);
      return true;
    }
    setStatus("replying");
    timer.current = setTimeout(() => {
      playMoveSound("move");
      setMoves([...next, reply]);
      setStatus("solving");
    }, 450);
    return true;
  };

  const retry = () => {
    setMoves((ms) => ms.slice(0, -1));
    setWrong(null);
    setStatus("solving");
  };

  const showSolution = () => {
    setWrong(null);
    setMoves(step.solution);
    setStatus("solved");
  };

  const highlights: Record<string, string> = {};
  if (wrong) {
    highlights[wrong.slice(0, 2)] = SQUARE_COLORS.wrong;
    highlights[wrong.slice(2, 4)] = SQUARE_COLORS.wrong;
  }

  return (
    <div className="flex flex-col gap-4">
      <StepText>{step.text}</StepText>
      <BoardBox>
        <ChessBoard
          fen={position.fen}
          orientation={solverColor === "w" ? "white" : "black"}
          movable={status === "solving" ? solverColor : "none"}
          onMove={onMove}
          lastMove={wrong ? null : position.last}
          highlights={highlights}
          id="lesson-board"
        />
      </BoardBox>
      {status === "solved" && <Feedback ok>{step.explanation}</Feedback>}
      {status === "wrong" && (
        <>
          <Feedback ok={false}>{t("wrongMove")}</Feedback>
          <div className="flex gap-2">
            <Button variant="secondary" className="h-10 flex-1 text-sm" onClick={retry}>
              {t("tryAgain")}
            </Button>
            <Button variant="secondary" className="h-10 flex-1 text-sm" onClick={showSolution}>
              {t("showSolution")}
            </Button>
          </div>
        </>
      )}
      {(status === "solving" || status === "replying") && step.hint && (
        <div className="text-sm">
          {showHint ? (
            <p className="rounded-xl bg-gold/15 px-4 py-2 text-ink">💡 {step.hint}</p>
          ) : (
            <button className="font-medium text-brand-600 hover:underline" onClick={() => setShowHint(true)}>
              {t("hint")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
