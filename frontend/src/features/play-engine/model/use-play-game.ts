"use client";

import { Chess } from "chess.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { gamesApi, type Game, type GameResult, type Termination } from "@/entities/game/api";
import { ApiError } from "@/shared/api/errors";
import { playMoveSound, soundForSan } from "@/shared/lib/chess/sound";
import { chooseBotMove } from "@/shared/lib/engine/bot";
import type { UciEngine } from "@/shared/lib/engine/engine";
import { errorMessage } from "@/shared/lib/messages";
import type { BoardMove } from "@/shared/ui/chess/chess-board";

export interface GameSetup {
  level: number;
  color: "w" | "b" | "random";
  fen?: string;
}

interface Replayed {
  chess: Chess;
  sans: string[];
  lastMove: { from: string; to: string } | null;
  result: GameResult;
  termination: Termination | null;
}

function replay(initialFen: string, moves: string[]): Replayed {
  const chess = new Chess(initialFen);
  const sans: string[] = [];
  let lastMove: Replayed["lastMove"] = null;
  for (const uci of moves) {
    const m = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    sans.push(m.san);
    lastMove = { from: m.from, to: m.to };
  }
  let result: GameResult = "*";
  let termination: Termination | null = null;
  if (chess.isCheckmate()) {
    result = chess.turn() === "w" ? "0-1" : "1-0";
    termination = "checkmate";
  } else if (chess.isStalemate()) {
    result = "1/2-1/2";
    termination = "stalemate";
  } else if (chess.isInsufficientMaterial()) {
    result = "1/2-1/2";
    termination = "insufficient_material";
  } else if (chess.isThreefoldRepetition()) {
    result = "1/2-1/2";
    termination = "threefold";
  } else if (chess.isDrawByFiftyMoves()) {
    result = "1/2-1/2";
    termination = "fifty_moves";
  }
  return { chess, sans, lastMove, result, termination };
}

export function usePlayGame(engine: UciEngine | null, engineReady: boolean) {
  const [game, setGame] = useState<Game | null>(null);
  const [moves, setMoves] = useState<string[]>([]);
  const [resigned, setResigned] = useState(false);
  /** Движок, который упал во время хода бота (сбрасывается сам при перезапуске движка) */
  const [failedEngine, setFailedEngine] = useState<UciEngine | null>(null);
  const [hint, setHint] = useState<{ from: string; to: string } | null>(null);
  const [hintLoading, setHintLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const botToken = useRef(0);
  const save = useRef<{ running: boolean; pending: { id: string; moves: string[] } | null }>({
    running: false,
    pending: null,
  });

  const state = useMemo(
    () => (game ? replay(game.initialFen, moves) : null),
    [game, moves],
  );
  const fen = state?.chess.fen() ?? null;
  const turn = state?.chess.turn() ?? "w";
  const result: GameResult = resigned
    ? game?.userColor === "w"
      ? "0-1"
      : "1-0"
    : (state?.result ?? "*");
  const termination: Termination | null = resigned ? "resignation" : (state?.termination ?? null);
  const finished = result !== "*";
  const userTurn = !!game && !finished && turn === game.userColor;
  const botTurn = !!game && !finished && turn !== game.userColor;
  const botBroken = !!engine && failedEngine === engine;
  /** Бот думает: его очередь, движок готов и не падал. */
  const thinking = botTurn && !!engine && engineReady && !botBroken;

  /** Сохранение по очереди: пока идёт запрос, копим только последнее состояние. */
  const persist = useCallback((id: string, next: string[]) => {
    const q = save.current;
    q.pending = { id, moves: next };
    if (q.running) return;
    q.running = true;
    void (async () => {
      while (q.pending) {
        const batch = q.pending;
        q.pending = null;
        try {
          await gamesApi.updateMoves(batch.id, batch.moves);
        } catch (e) {
          // 409 — партия уже закончена на сервере (например, сдача) — это не ошибка для игрока
          if (!(e instanceof ApiError && e.status === 409)) {
            setError(errorMessage(e instanceof ApiError ? e.code : "UNKNOWN_ERROR"));
          }
        }
      }
      q.running = false;
    })();
  }, []);

  const applyMove = useCallback(
    (g: Game, current: string[], uci: string): string[] | null => {
      const chess = replay(g.initialFen, current).chess;
      try {
        const m = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
        playMoveSound(soundForSan(m.san, chess.isGameOver()));
      } catch {
        return null;
      }
      return [...current, uci];
    },
    [],
  );

  // Ход бота
  useEffect(() => {
    if (!game || !engine || !thinking) return;
    const token = ++botToken.current;
    const fenNow = fen!;
    const movesNow = moves;
    const started = Date.now();
    chooseBotMove(engine, fenNow, game.engineLevel)
      .then(async (uci) => {
        // Небольшая пауза, чтобы мгновенный ход слабого бота не выглядел как «телепорт».
        const wait = 350 - (Date.now() - started);
        if (wait > 0) await new Promise((r) => setTimeout(r, wait));
        if (token !== botToken.current || !uci) return;
        const next = applyMove(game, movesNow, uci);
        if (!next) return;
        setMoves(next);
        persist(game.id, next);
      })
      .catch(() => {
        if (token !== botToken.current) return;
        setFailedEngine(engine);
        setError("Движок перестал отвечать. Перезапустите его.");
      });
  }, [game, engine, thinking, fen, moves, applyMove, persist]);

  const start = useCallback(
    async (setup: GameSetup) => {
      setStarting(true);
      setError(null);
      const color = setup.color === "random" ? (Math.random() < 0.5 ? "w" : "b") : setup.color;
      try {
        const created = await gamesApi.create({
          engineLevel: setup.level,
          userColor: color,
          initialFen: setup.fen,
        });
        botToken.current++;
        engine?.stop();
        await engine?.newGame().catch(() => undefined);
        setResigned(false);
        setHint(null);
        setMoves([]);
        setGame(created);
      } catch (e) {
        setError(errorMessage(e instanceof ApiError ? e.code : "UNKNOWN_ERROR"));
      } finally {
        setStarting(false);
      }
    },
    [engine],
  );

  /** Продолжить незаконченную партию */
  const resume = useCallback((existing: Game) => {
    setResigned(existing.termination === "resignation");
    setHint(null);
    setMoves(existing.moves);
    setGame(existing);
  }, []);

  const userMove = useCallback(
    (move: BoardMove): boolean => {
      if (!game || !userTurn) return false;
      const uci = move.from + move.to + (move.promotion ?? "");
      const next = applyMove(game, moves, uci);
      if (!next) return false;
      setHint(null);
      setMoves(next);
      persist(game.id, next);
      return true;
    },
    [game, userTurn, moves, applyMove, persist],
  );

  /** Отменить свой последний ход (и ответ бота, если он уже был). */
  const undo = useCallback(() => {
    if (!game || finished || moves.length === 0) return;
    botToken.current++;
    engine?.stop();
    const startTurn = new Chess(game.initialFen).turn();
    const plyColor = (i: number) => (i % 2 === 0 ? startTurn : startTurn === "w" ? "b" : "w");
    let n = moves.length;
    // Убираем ходы с конца, пока не снимем последний ход игрока
    while (n > 0) {
      n--;
      if (plyColor(n) === game.userColor) break;
    }
    if (plyColor(n) !== game.userColor) return; // у игрока ещё не было ходов
    const next = moves.slice(0, n);
    setHint(null);
    setMoves(next);
    persist(game.id, next);
  }, [game, finished, moves, engine, persist]);

  const requestHint = useCallback(async () => {
    if (!engine || !fen || !userTurn) return;
    setHintLoading(true);
    try {
      const res = await engine.search({ fen, depth: 14 });
      if (!res.cancelled && res.bestMove) {
        setHint({ from: res.bestMove.slice(0, 2), to: res.bestMove.slice(2, 4) });
      }
    } catch {
      setError("Движок перестал отвечать. Перезапустите его.");
    } finally {
      setHintLoading(false);
    }
  }, [engine, fen, userTurn]);

  const resign = useCallback(async () => {
    if (!game || finished) return;
    botToken.current++;
    engine?.stop();
    try {
      // сначала дописываем ходы, потом сдаёмся
      await gamesApi.updateMoves(game.id, moves).catch(() => undefined);
      await gamesApi.resign(game.id);
      setResigned(true);
      playMoveSound("end");
    } catch (e) {
      setError(errorMessage(e instanceof ApiError ? e.code : "UNKNOWN_ERROR"));
    }
  }, [game, finished, engine, moves]);

  const reset = useCallback(() => {
    botToken.current++;
    engine?.stop();
    setGame(null);
    setMoves([]);
    setHint(null);
    setResigned(false);
  }, [engine]);

  return {
    game,
    fen,
    turn,
    moves,
    sans: state?.sans ?? [],
    lastMove: state?.lastMove ?? null,
    result,
    termination,
    finished,
    userTurn,
    thinking,
    hint,
    hintLoading,
    error,
    starting,
    clearError: () => setError(null),
    start,
    resume,
    userMove,
    undo,
    requestHint,
    resign,
    reset,
  };
}
