/** Оценка позиции. cp — сантипешки, mate — ходов до мата (знак = кто ставит). */
export type Score = { type: "cp"; value: number } | { type: "mate"; value: number };

export interface InfoLine {
  depth: number;
  multipv: number;
  /** С точки зрения стороны, которая ходит (как присылает движок). */
  score: Score;
  bound: "exact" | "lower" | "upper";
  pv: string[];
  nodes: number | null;
}

/** Разбор строки `info ...`. Возвращает null для строк без оценки (currmove и т.п.). */
export function parseInfo(line: string): InfoLine | null {
  if (!line.startsWith("info ")) return null;
  const t = line.split(/\s+/);
  let depth: number | null = null;
  let multipv = 1;
  let score: Score | null = null;
  let bound: InfoLine["bound"] = "exact";
  let nodes: number | null = null;
  let pv: string[] = [];
  for (let i = 1; i < t.length; i++) {
    switch (t[i]) {
      case "depth":
        depth = toInt(t[++i]);
        break;
      case "multipv":
        multipv = toInt(t[++i]) ?? 1;
        break;
      case "nodes":
        nodes = toInt(t[++i]);
        break;
      case "score": {
        const kind = t[++i];
        const value = toInt(t[++i]);
        if ((kind === "cp" || kind === "mate") && value !== null) {
          score = { type: kind, value };
        }
        const next = t[i + 1];
        if (next === "lowerbound" || next === "upperbound") {
          bound = next === "lowerbound" ? "lower" : "upper";
          i++;
        }
        break;
      }
      case "pv":
        pv = t.slice(i + 1).filter(Boolean);
        i = t.length;
        break;
    }
  }
  if (depth === null || score === null) return null;
  return { depth, multipv, score, bound, pv, nodes };
}

/** `bestmove e2e4 ponder e7e5` → "e2e4"; `bestmove (none)` → null */
export function parseBestMove(line: string): string | null | undefined {
  if (!line.startsWith("bestmove")) return undefined;
  const move = line.split(/\s+/)[1];
  return move && move !== "(none)" ? move : null;
}

/** Переводит оценку из точки зрения ходящей стороны в точку зрения белых. */
export function toWhitePov(score: Score, sideToMove: "w" | "b"): Score {
  return sideToMove === "w" ? score : { type: score.type, value: -score.value };
}

function toInt(s: string | undefined): number | null {
  if (s === undefined) return null;
  const n = Number.parseInt(s, 10);
  return Number.isFinite(n) ? n : null;
}
