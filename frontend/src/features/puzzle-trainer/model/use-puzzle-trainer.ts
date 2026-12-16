"use client";

import { Chess } from "chess.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { puzzlesApi, type Difficulty, type MoveResult, type StartedPuzzle } from "@/entities/puzzle/api";
import { notifyProgress } from "@/entities/progress/api";
import { ApiError } from "@/shared/api/errors";
import { playMoveSound, soundForSan } from "@/shared/lib/chess/sound";
import { errorMessage } from "@/shared/lib/messages";
import type { BoardMove } from "@/shared/ui/chess/chess-board";

export type TrainerMode =
  | { kind: "rated"; difficulty: Difficulty }
  | { kind: "theme"; themes: string[]; difficulty: Difficulty }
  | { kind: "daily" }
  /** Свой источник задач (повтор ошибок, тест уровня): key меняется — грузим заново */
  | { kind: "custom"; key: string };

/** Загрузчик задачи для режима custom. null — задач больше нет. */
export type PuzzleLoader = () => Promise<StartedPuzzle | null>;

export type Phase =
  | "loading"
  | "intro" // показываем позицию до хода соперника
  | "solving"
  | "checking"
  | "solved"
  | "failed"
  | "empty"
  /** Дневной лимит бесплатного тарифа */
  | "limit"
  | "error";

const SETUP_DELAY = 600;
const REPLY_DELAY = 400;
const SOLUTION_STEP = 700;

export function usePuzzleTrainer(mode: TrainerMode, loader?: PuzzleLoader) {
  const loaderRef = useRef(loader);
  useEffect(() => {
    loaderRef.current = loader;
  });
  const [started, setStarted] = useState<StartedPuzzle | null>(null);
  /** Сыгранные ходы (UCI), начиная с подводки */
  const [moves, setMoves] = useState<string[]>([]);
  const [phase, setPhase] = useState<Phase>("loading");
  const [ply, setPly] = useState(1);
  const [wrongMove, setWrongMove] = useState<string | null>(null);
  const [solution, setSolution] = useState<string[] | null>(null);
  const [showingSolution, setShowingSolution] = useState(false);
  const [ratingChange, setRatingChange] = useState<{
    before: number;
    after: number;
  } | null>(null);
  const [hintSquare, setHintSquare] = useState<string | null>(null);
  const [rated, setRated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const token = useRef(0);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };
  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const position = useMemo(() => {
    if (!started) return null;
    const chess = new Chess(started.puzzle.fen);
    let last: { from: string; to: string } | null = null;
    for (const uci of moves) {
      const m = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4],
      });
      last = { from: m.from, to: m.to };
    }
    return { fen: chess.fen(), lastMove: last, turn: chess.turn() };
  }, [started, moves]);

  /** Цвет решающего: тот, кто ходит после подводки */
  const solverColor: "w" | "b" | null = started ? (started.puzzle.fen.split(" ")[1] === "w" ? "b" : "w") : null;

  const modeKey = JSON.stringify(mode);
  const load = useCallback(async () => {
    const my = ++token.current;
    clearTimers();
    setPhase("loading");
    setError(null);
    setWrongMove(null);
    setSolution(null);
    setShowingSolution(false);
    setRatingChange(null);
    setHintSquare(null);
    try {
      const m = JSON.parse(modeKey) as TrainerMode;
      const next =
        m.kind === "custom"
          ? await (loaderRef.current ?? (() => Promise.resolve(null)))()
          : m.kind === "daily"
            ? await puzzlesApi.startDaily()
            : await puzzlesApi.next(
                m.kind === "theme"
                  ? {
                      mode: "theme",
                      themes: m.themes,
                      difficulty: m.difficulty,
                    }
                  : { mode: "rated", difficulty: m.difficulty },
              );
      if (my !== token.current) return;
      if (!next) {
        setStarted(null);
        setPhase("empty");
        return;
      }
      setStarted(next);
      setRated(next.rated);
      setMoves([]);
      setPly(1);
      setPhase("intro");
      later(() => {
        if (my !== token.current) return;
        setMoves([next.puzzle.setupMove]);
        playMoveSound("move");
        setPhase("solving");
      }, SETUP_DELAY);
    } catch (e) {
      if (my !== token.current) return;
      if (e instanceof ApiError && e.code === "NO_PUZZLES") setPhase("empty");
      else if (e instanceof ApiError && e.code === "DAILY_LIMIT_REACHED") setPhase("limit");
      else {
        setError(errorMessage(e instanceof ApiError ? e.code : "UNKNOWN_ERROR"));
        setPhase("error");
      }
    }
  }, [modeKey]);

  useEffect(() => {
    // Загрузка первой задачи при открытии страницы и смене режима
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const finish = (res: MoveResult) => {
    setRatingChange(res.rating);
    notifyProgress();
    if (res.solved) {
      setPhase("solved");
      setStreak((s) => s + 1);
      playMoveSound("end");
    } else {
      setPhase("failed");
      setSolution(res.solution);
      setStreak(0);
    }
  };

  const userMove = useCallback(
    (move: BoardMove): boolean => {
      if (phase !== "solving" || !started || !position) return false;
      const uci = move.from + move.to + (move.promotion ?? "");
      const chess = new Chess(position.fen);
      let san: string;
      try {
        san = chess.move({
          from: move.from,
          to: move.to,
          promotion: move.promotion,
        }).san;
      } catch {
        return false;
      }
      const my = token.current;
      playMoveSound(soundForSan(san, chess.isGameOver()));
      setMoves((ms) => [...ms, uci]);
      setHintSquare(null);
      setPhase("checking");
      puzzlesApi
        .move(started.attemptId, ply, uci)
        .then((res) => {
          if (my !== token.current) return;
          if (res.result === "wrong") {
            setWrongMove(uci);
            finish(res);
            return;
          }
          setPly(res.nextPly);
          if (res.reply) {
            const reply = res.reply;
            later(() => {
              if (my !== token.current) return;
              setMoves((ms) => [...ms, reply]);
              playMoveSound("move");
              if (res.solved) finish(res);
              else setPhase("solving");
            }, REPLY_DELAY);
          } else if (res.solved) finish(res);
          else setPhase("solving");
        })
        .catch((e) => {
          if (my !== token.current) return;
          // ход не принят — откатываем его
          setMoves((ms) => ms.slice(0, -1));
          setError(errorMessage(e instanceof ApiError ? e.code : "UNKNOWN_ERROR"));
          setPhase("solving");
        });
      return true;
    },
    [phase, started, position, ply],
  );

  const hint = useCallback(async () => {
    if (!started || phase !== "solving") return;
    try {
      const res = await puzzlesApi.hint(started.attemptId);
      setHintSquare(res.square);
      setRated(res.rated);
    } catch (e) {
      setError(errorMessage(e instanceof ApiError ? e.code : "UNKNOWN_ERROR"));
    }
  }, [started, phase]);

  const giveUp = useCallback(async () => {
    if (!started || phase !== "solving") return;
    try {
      finish(await puzzlesApi.giveUp(started.attemptId));
    } catch (e) {
      setError(errorMessage(e instanceof ApiError ? e.code : "UNKNOWN_ERROR"));
    }
  }, [started, phase]);

  /** Проиграть решение с места ошибки */
  const playSolution = useCallback(() => {
    if (!solution || showingSolution) return;
    const my = token.current;
    const hadWrongMove = wrongMove !== null;
    setShowingSolution(true);
    setWrongMove(null);
    // убираем ошибочный ход, если он был
    setMoves((ms) => (hadWrongMove ? ms.slice(0, -1) : ms));
    solution.forEach((uci, i) => {
      later(
        () => {
          if (my !== token.current) return;
          setMoves((ms) => [...ms, uci]);
          playMoveSound("move");
        },
        SOLUTION_STEP * (i + 1),
      );
    });
  }, [solution, showingSolution, wrongMove]);

  return {
    started,
    phase,
    position,
    solverColor,
    rated,
    wrongMove,
    hintSquare,
    ratingChange,
    solution,
    showingSolution,
    error,
    streak,
    clearError: () => setError(null),
    userMove,
    hint,
    giveUp,
    playSolution,
    next: load,
  };
}
