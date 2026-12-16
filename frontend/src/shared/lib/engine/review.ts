import { Chess } from "chess.js";
import {
  MATE_CP,
  averageAccuracy,
  classifyMove,
  moveAccuracy,
  scoreToCp,
  winChance,
  type MoveClass,
} from "../chess/eval";
import type { Score } from "../chess/uci";
import type { UciEngine } from "./engine";

export interface PositionEval {
  /** Оценка с точки зрения белых в сантипешках (мат = ±10000) */
  whiteCp: number;
  /** Шансы белых 0..100 */
  whiteWin: number;
  /** Мат: >0 — белые ставят мат в N, <0 — чёрные. null — мата нет */
  mateFor: number | null;
  bestMove: string | null;
  score: Score | null;
}

export interface ReviewedMove {
  ply: number;
  color: "w" | "b";
  san: string;
  uci: string;
  bestMove: string | null;
  bestSan: string | null;
  cls: MoveClass;
  accuracy: number;
  /** Оценка после хода (белые) */
  whiteCp: number;
}

export interface GameReviewResult {
  depth: number;
  moves: ReviewedMove[];
  /** Оценка каждой позиции, включая стартовую (moves.length + 1) */
  positions: PositionEval[];
  accuracyWhite: number | null;
  accuracyBlack: number | null;
}

export interface ReviewOptions {
  depth?: number;
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
}

export class ReviewAbortedError extends Error {
  constructor() {
    super("Разбор отменён");
    this.name = "ReviewAbortedError";
  }
}

export async function reviewGame(
  engine: UciEngine,
  initialFen: string,
  uciMoves: readonly string[],
  { depth = 12, onProgress, signal }: ReviewOptions = {},
): Promise<GameReviewResult> {
  const chess = new Chess(initialFen);
  const fens = [chess.fen()];
  const played: { san: string; uci: string; color: "w" | "b" }[] = [];
  for (const uci of uciMoves) {
    const color = chess.turn();
    const move = chess.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4],
    });
    played.push({ san: move.san, uci, color });
    fens.push(chess.fen());
  }

  const positions: PositionEval[] = [];
  for (let i = 0; i < fens.length; i++) {
    if (signal?.aborted) throw new ReviewAbortedError();
    positions.push(await evaluatePosition(engine, fens[i], depth));
    if (signal?.aborted) throw new ReviewAbortedError();
    onProgress?.(i + 1, fens.length);
  }

  const moves: ReviewedMove[] = played.map((m, i) => {
    const before = positions[i];
    const after = positions[i + 1];
    const sign = m.color === "w" ? 1 : -1;
    const winBefore = m.color === "w" ? before.whiteWin : 100 - before.whiteWin;
    const winAfter = m.color === "w" ? after.whiteWin : 100 - after.whiteWin;
    const hadMate = before.mateFor !== null && before.mateFor * sign > 0;
    const stillMate =
      (after.mateFor !== null && after.mateFor * sign > 0) ||
      (after.whiteCp * sign >= MATE_CP); // поставили мат
    const isBestMove = before.bestMove === m.uci;
    return {
      ply: i + 1,
      color: m.color,
      san: m.san,
      uci: m.uci,
      bestMove: before.bestMove,
      bestSan: before.bestMove ? uciToSan(fens[i], before.bestMove) : null,
      cls: classifyMove({ winBefore, winAfter, isBestMove, lostMate: hadMate && !stillMate }),
      accuracy: isBestMove ? 100 : moveAccuracy(winBefore, winAfter),
      whiteCp: after.whiteCp,
    };
  });

  return {
    depth,
    moves,
    positions,
    accuracyWhite: averageAccuracy(moves.filter((m) => m.color === "w").map((m) => m.accuracy)),
    accuracyBlack: averageAccuracy(moves.filter((m) => m.color === "b").map((m) => m.accuracy)),
  };
}

/** Оценка одной позиции. Конец партии считаем сами, без движка. */
export async function evaluatePosition(
  engine: UciEngine,
  fen: string,
  depth: number,
): Promise<PositionEval> {
  const chess = new Chess(fen);
  if (chess.isCheckmate()) {
    const whiteWon = chess.turn() === "b";
    return {
      whiteCp: whiteWon ? MATE_CP : -MATE_CP,
      whiteWin: whiteWon ? 100 : 0,
      mateFor: null,
      bestMove: null,
      score: null,
    };
  }
  if (chess.isDraw() || chess.isStalemate()) {
    return { whiteCp: 0, whiteWin: 50, mateFor: null, bestMove: null, score: null };
  }
  const result = await engine.search({ fen, depth, multiPv: 1 });
  if (result.cancelled) throw new ReviewAbortedError();
  const top = result.lines[0];
  if (!top) {
    return { whiteCp: 0, whiteWin: 50, mateFor: null, bestMove: result.bestMove, score: null };
  }
  return {
    whiteCp: scoreToCp(top.score),
    whiteWin: winChance(top.score),
    mateFor: top.score.type === "mate" ? top.score.value : null,
    bestMove: result.bestMove,
    score: top.score,
  };
}

export function uciToSan(fen: string, uci: string): string | null {
  try {
    const chess = new Chess(fen);
    return chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san;
  } catch {
    return null;
  }
}
