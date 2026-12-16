import { describe, expect, it } from "vitest";
import {
  classifyMove,
  formatScore,
  moveAccuracy,
  scoreToCp,
  winChance,
} from "../eval";
import { formatLine, pvToSan } from "../san";
import { parseBestMove, parseInfo, toWhitePov } from "../uci";

describe("линии движка в SAN", () => {
  it("нумерация с хода белых и с хода чёрных", () => {
    const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const sans = pvToSan(start, ["e2e4", "e7e5", "g1f3"]);
    expect(formatLine(start, sans)).toBe("1. e4 e5 2. Nf3");
    const afterE4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
    expect(formatLine(afterE4, pvToSan(afterE4, ["e7e5", "g1f3", "b8c6"]))).toBe("1… e5 2. Nf3 Nc6");
  });
  it("обрывается на некорректном ходе", () => {
    const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    expect(pvToSan(start, ["e2e4", "e2e4"])).toEqual(["e4"]);
  });
});

describe("parseInfo", () => {
  it("обычная строка с pv", () => {
    const info = parseInfo(
      "info depth 14 seldepth 22 multipv 2 score cp -35 nodes 92907 nps 387112 hashfull 26 time 240 pv b1c3 b8c6 g1f3",
    );
    expect(info).toEqual({
      depth: 14,
      multipv: 2,
      score: { type: "cp", value: -35 },
      bound: "exact",
      pv: ["b1c3", "b8c6", "g1f3"],
      nodes: 92907,
    });
  });
  it("мат и граница", () => {
    expect(parseInfo("info depth 5 score mate -3 lowerbound pv e2e4")).toMatchObject({
      score: { type: "mate", value: -3 },
      bound: "lower",
      multipv: 1,
    });
  });
  it("строки без оценки — null", () => {
    expect(parseInfo("info depth 10 currmove e2e4 currmovenumber 1")).toBeNull();
    expect(parseInfo("info string NNUE evaluation using nn.nnue")).toBeNull();
    expect(parseInfo("bestmove e2e4")).toBeNull();
  });
});

describe("parseBestMove", () => {
  it("ход, (none) и не bestmove", () => {
    expect(parseBestMove("bestmove e7e8q ponder a1a2")).toBe("e7e8q");
    expect(parseBestMove("bestmove (none)")).toBeNull();
    expect(parseBestMove("info depth 1")).toBeUndefined();
  });
});

describe("оценки", () => {
  it("toWhitePov разворачивает для чёрных", () => {
    expect(toWhitePov({ type: "cp", value: 50 }, "b")).toEqual({ type: "cp", value: -50 });
    expect(toWhitePov({ type: "mate", value: 2 }, "w")).toEqual({ type: "mate", value: 2 });
  });
  it("winChance: 0 → 50, растёт с перевесом, мат → 100/0", () => {
    expect(winChance({ type: "cp", value: 0 })).toBeCloseTo(50);
    expect(winChance({ type: "cp", value: 300 })).toBeGreaterThan(74);
    expect(winChance({ type: "cp", value: 300 })).toBeLessThan(76);
    expect(winChance({ type: "cp", value: -300 })).toBeCloseTo(100 - winChance({ type: "cp", value: 300 }));
    expect(winChance({ type: "mate", value: 3 })).toBe(100);
    expect(winChance({ type: "mate", value: -1 })).toBe(0);
  });
  it("scoreToCp: мат ближе — больше", () => {
    expect(scoreToCp({ type: "mate", value: 1 })).toBeGreaterThan(scoreToCp({ type: "mate", value: 5 }));
    expect(scoreToCp({ type: "mate", value: -2 })).toBeLessThan(-9000);
    expect(scoreToCp({ type: "cp", value: 99999 })).toBeLessThan(10000);
  });
  it("moveAccuracy: без потерь 100, большая потеря → около 0", () => {
    expect(moveAccuracy(60, 60)).toBeCloseTo(100, 0);
    expect(moveAccuracy(60, 70)).toBeCloseTo(100, 0);
    expect(moveAccuracy(90, 10)).toBeLessThan(5);
  });
  it("classifyMove: пороги", () => {
    const c = (drop: number, extra: Partial<Parameters<typeof classifyMove>[0]> = {}) =>
      classifyMove({ winBefore: 60, winAfter: 60 - drop, isBestMove: false, lostMate: false, ...extra });
    expect(c(0, { isBestMove: true })).toBe("best");
    expect(c(1)).toBe("excellent");
    expect(c(3)).toBe("good");
    expect(c(6)).toBe("inaccuracy");
    expect(c(12)).toBe("mistake");
    expect(c(30)).toBe("blunder");
    expect(c(6, { lostMate: true })).toBe("mistake");
  });
  it("formatScore", () => {
    expect(formatScore({ type: "cp", value: 123 })).toBe("+1.2");
    expect(formatScore({ type: "cp", value: -40 })).toBe("−0.4");
    expect(formatScore({ type: "cp", value: 2 })).toBe("0.0");
    expect(formatScore({ type: "mate", value: 3 })).toBe("M3");
    expect(formatScore({ type: "mate", value: -2 })).toBe("−M2");
  });
});
