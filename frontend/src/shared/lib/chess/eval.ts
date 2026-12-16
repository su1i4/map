import type { Score } from "./uci";

/** Эквивалент мата в сантипешках — для графика и шкалы. */
export const MATE_CP = 10_000;

/** Оценка → сантипешки (мат = ±10000, ближе мат — больше). */
export function scoreToCp(score: Score): number {
  if (score.type === "cp") return clamp(score.value, -MATE_CP + 100, MATE_CP - 100);
  if (score.value === 0) return 0;
  const sign = score.value > 0 ? 1 : -1;
  return sign * (MATE_CP - Math.min(Math.abs(score.value), 99));
}

/**
 * Шансы на победу 0..100 по формуле Lichess (по сантипешкам).
 * 0 cp → 50%, +300 → ~75%, мат → 100%.
 */
export function winChance(score: Score): number {
  if (score.type === "mate") {
    if (score.value === 0) return 50;
    return score.value > 0 ? 100 : 0;
  }
  const cp = clamp(score.value, -1000, 1000);
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

/** Точность хода 0..100 по падению шансов (формула Lichess). */
export function moveAccuracy(winBefore: number, winAfter: number): number {
  const drop = Math.max(0, winBefore - winAfter);
  const acc = 103.1668 * Math.exp(-0.04354 * drop) - 3.1669;
  return clamp(acc, 0, 100);
}

export type MoveClass =
  | "best"
  | "excellent"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "blunder"
  | "book";

/**
 * Классификация хода по падению шансов на победу (с точки зрения сходившего).
 * Пороги как у Lichess: 5 / 10 / 15 процентных пунктов.
 */
export function classifyMove(params: {
  winBefore: number;
  winAfter: number;
  isBestMove: boolean;
  /** До хода у игрока был форсированный мат, после — нет */
  lostMate: boolean;
}): MoveClass {
  const drop = params.winBefore - params.winAfter;
  if (params.isBestMove) return "best";
  if (params.lostMate && drop >= 5) return drop >= 15 ? "blunder" : "mistake";
  if (drop >= 15) return "blunder";
  if (drop >= 10) return "mistake";
  if (drop >= 5) return "inaccuracy";
  if (drop >= 2) return "good";
  return "excellent";
}

/** Средняя точность по ходам. Нет ходов — null. */
export function averageAccuracy(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** Текст оценки: «+1.2», «−0.4», «M3», «−M2». */
export function formatScore(score: Score): string {
  if (score.type === "mate") {
    if (score.value === 0) return "#";
    return `${score.value < 0 ? "−" : ""}M${Math.abs(score.value)}`;
  }
  const pawns = score.value / 100;
  if (Math.abs(pawns) < 0.05) return "0.0";
  return `${pawns > 0 ? "+" : "−"}${Math.abs(pawns).toFixed(1)}`;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}
