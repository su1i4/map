"use client";

import { Chess } from "chess.js";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LessonStep } from "@/entities/lesson/types";
import { playMoveSound, soundForSan } from "@/shared/lib/chess/sound";
import { chooseBotMove } from "@/shared/lib/engine/bot";
import { useEngine } from "@/shared/lib/engine/use-engine";
import { Button } from "@/shared/ui/button";
import { ChessBoard, type BoardMove } from "@/shared/ui/chess/chess-board";
import { Spinner } from "@/shared/ui/spinner";
import { BoardBox, Feedback, StepText, type StepProps } from "./common";

type PlayOut = Extract<LessonStep, { type: "playOut" }>;

export function PlayOutStep({ step, onResult }: StepProps<PlayOut>) {
  const { engine, status: engineStatus, restart } = useEngine();
  const [moves, setMoves] = useState<string[]>([]);
  const [attempt, setAttempt] = useState(0);
  const solver = step.fen.split(" ")[1] === "b" ? "b" : "w";
  const token = useRef(0);

  const state = useMemo(() => {
    const chess = new Chess(step.fen);
    let last: { from: string; to: string } | null = null;
    let promoted = false;
    for (const m of moves) {
      const mv = chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
      if (mv.promotion && mv.color === solver) promoted = true;
      last = { from: mv.from, to: mv.to };
    }
    const solverMoves = Math.ceil(moves.length / 2);
    const won = step.goal === "mate" ? chess.isCheckmate() && chess.turn() !== solver : promoted;
    const over = won || chess.isGameOver() || (chess.turn() === solver && solverMoves >= step.maxMoves);
    return { chess, fen: chess.fen(), last, won, over, solverMoves };
  }, [step, moves, solver]);

  const botTurn = !state.over && state.chess.turn() !== solver;

  // Ответ движка
  useEffect(() => {
    if (!botTurn || !engine || engineStatus !== "ready") return;
    const my = ++token.current;
    const fen = state.fen;
    void chooseBotMove(engine, fen, step.engineLevel)
      .then((uci) => {
        if (my !== token.current || !uci) return;
        const c = new Chess(fen);
        const mv = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
        playMoveSound(soundForSan(mv.san, c.isGameOver()));
        setMoves((ms) => [...ms, uci]);
      })
      .catch(() => undefined);
  }, [botTurn, engine, engineStatus, state.fen, step.engineLevel]);

  // Сообщаем результат, когда партия закончилась
  const reportedAttempt = useRef(-1);
  useEffect(() => {
    if (!state.over || reportedAttempt.current === attempt) return;
    reportedAttempt.current = attempt;
    onResult({ moves }, state.won);
  }, [state.over, state.won, attempt, moves, onResult]);

  const onMove = (m: BoardMove): boolean => {
    if (state.over || state.chess.turn() !== solver) return false;
    const c = new Chess(state.fen);
    try {
      const mv = c.move({ from: m.from, to: m.to, promotion: m.promotion });
      playMoveSound(soundForSan(mv.san, c.isGameOver()));
    } catch {
      return false;
    }
    setMoves((ms) => [...ms, m.from + m.to + (m.promotion ?? "")]);
    return true;
  };

  const reset = () => {
    token.current++;
    setMoves([]);
    setAttempt((a) => a + 1);
  };

  return (
    <div className="flex flex-col gap-4">
      <StepText>{step.text}</StepText>
      <p className="text-sm text-muted" data-testid="playout-counter">
        {step.goal === "mate" ? "Цель: поставить мат" : "Цель: провести пешку в ферзи"} · ходов: {state.solverMoves} из{" "}
        {step.maxMoves}
      </p>
      <BoardBox>
        <ChessBoard
          fen={state.fen}
          orientation={solver === "w" ? "white" : "black"}
          movable={!state.over && state.chess.turn() === solver ? solver : "none"}
          onMove={onMove}
          lastMove={state.last}
          id="lesson-board"
        />
      </BoardBox>
      {engineStatus === "error" && (
        <Feedback ok={false}>
          Движок не загрузился.{" "}
          <button className="font-semibold underline" onClick={restart}>
            Перезапустить
          </button>
        </Feedback>
      )}
      {botTurn && engineStatus !== "error" && (
        <p className="flex items-center gap-2 text-sm text-muted">
          <Spinner className="size-4" /> Соперник думает…
        </p>
      )}
      {state.over && (
        <>
          <Feedback ok={state.won}>
            {state.won
              ? "Цель достигнута!"
              : state.chess.isStalemate()
                ? "Это пат — ничья. Попробуйте ещё раз, оставляйте королю свободные поля."
                : "Не получилось уложиться в ходы. Попробуйте ещё раз."}
          </Feedback>
          {!state.won && (
            <Button variant="secondary" className="h-10 text-sm" onClick={reset}>
              Начать заново
            </Button>
          )}
        </>
      )}
    </div>
  );
}
