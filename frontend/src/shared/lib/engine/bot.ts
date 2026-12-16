import { Chess } from "chess.js";
import type { UciEngine } from "./engine";

export interface BotLevel {
  level: number;
  title: string;
  /** Примерный рейтинг для ориентира */
  approxElo: number;
  skillLevel: number;
  depth?: number;
  movetimeMs?: number;
  elo?: number;
  /** Вероятность сыграть случайный ход вместо хода движка (имитация зевков новичка) */
  randomMoveChance: number;
}

/**
 * Уровни 1–5: ограниченная глубина + Skill Level + случайные ходы.
 * Уровни 6–10: встроенное ограничение по Elo (Stockfish не умеет слабее 1320).
 */
export const BOT_LEVELS: readonly BotLevel[] = [
  { level: 1, title: "Новичок", approxElo: 400, skillLevel: 0, depth: 1, randomMoveChance: 0.35 },
  { level: 2, title: "Начинающий", approxElo: 600, skillLevel: 1, depth: 2, randomMoveChance: 0.2 },
  { level: 3, title: "Любитель", approxElo: 800, skillLevel: 3, depth: 3, randomMoveChance: 0.1 },
  { level: 4, title: "Клубный", approxElo: 1000, skillLevel: 5, depth: 5, randomMoveChance: 0.05 },
  { level: 5, title: "Уверенный", approxElo: 1200, skillLevel: 8, depth: 6, randomMoveChance: 0 },
  { level: 6, title: "Разрядник", approxElo: 1400, skillLevel: 20, movetimeMs: 300, elo: 1400, randomMoveChance: 0 },
  { level: 7, title: "Кандидат", approxElo: 1600, skillLevel: 20, movetimeMs: 400, elo: 1600, randomMoveChance: 0 },
  { level: 8, title: "Мастер", approxElo: 1900, skillLevel: 20, movetimeMs: 500, elo: 1900, randomMoveChance: 0 },
  { level: 9, title: "Гроссмейстер", approxElo: 2300, skillLevel: 20, movetimeMs: 700, elo: 2300, randomMoveChance: 0 },
  { level: 10, title: "Максимум", approxElo: 3000, skillLevel: 20, movetimeMs: 1000, randomMoveChance: 0 },
];

export function getBotLevel(level: number): BotLevel {
  const found = BOT_LEVELS.find((l) => l.level === level);
  if (!found) throw new RangeError(`Нет уровня ${level}`);
  return found;
}

/**
 * Ход бота в UCI. null — ходов нет (мат/пат) или поиск прерван.
 * rng можно подменить в тестах.
 */
export async function chooseBotMove(
  engine: UciEngine,
  fen: string,
  level: number,
  rng: () => number = Math.random,
): Promise<string | null> {
  const cfg = getBotLevel(level);
  const legal = new Chess(fen).moves({ verbose: true });
  if (legal.length === 0) return null;

  const toUci = (m: (typeof legal)[number]) => m.from + m.to + (m.promotion ?? "");
  if (cfg.randomMoveChance > 0 && rng() < cfg.randomMoveChance) {
    return toUci(legal[Math.floor(rng() * legal.length) % legal.length]);
  }

  const result = await engine.search({
    fen,
    depth: cfg.depth,
    movetimeMs: cfg.movetimeMs,
    skillLevel: cfg.skillLevel,
    elo: cfg.elo ?? null,
    multiPv: 1,
  });
  if (result.cancelled) return null;
  if (result.bestMove && legal.some((m) => toUci(m) === result.bestMove)) {
    return result.bestMove;
  }
  // Движок не дал хода (не должно случаться) — не зависаем, ходим любым легальным.
  return toUci(legal[0]);
}
