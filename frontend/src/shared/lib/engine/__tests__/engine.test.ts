import { Chess } from "chess.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BOT_LEVELS, chooseBotMove } from "../bot";
import { EngineError, UciEngine, type EngineTransport } from "../engine";
import { evaluatePosition, reviewGame } from "../review";
import { createNodeTransport } from "./node-transport";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
/** Мат в 1 для белых: Ла8# */
const MATE_IN_1 = "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1";
/** Та же расстановка, но ходят чёрные: мата нет, у белых лишняя ладья (≈ +3) — проверка знака */
const BLACK_MATED_IN_1 = "6k1/5ppp/8/8/8/8/8/R5K1 b - - 0 1";

describe("UciEngine + Stockfish", () => {
  let engine: UciEngine;

  beforeAll(async () => {
    engine = new UciEngine(createNodeTransport());
    await engine.ready();
  });
  afterAll(() => engine.destroy());

  it("находит мат в 1", async () => {
    const res = await engine.search({ fen: MATE_IN_1, depth: 8 });
    expect(res.cancelled).toBe(false);
    expect(res.bestMove).toBe("a1a8");
    expect(res.lines[0].score).toEqual({ type: "mate", value: 1 });
  });

  it("оценка всегда с точки зрения белых", async () => {
    const res = await engine.search({ fen: BLACK_MATED_IN_1, depth: 8 });
    // ходят чёрные, но перевес у белых → оценка должна быть положительной
    const s = res.lines[0].score;
    expect(s.type).toBe("cp");
    expect(s.value).toBeGreaterThan(150);
  });

  it("MultiPV: несколько разных лучших линий", async () => {
    const res = await engine.search({ fen: START, depth: 8, multiPv: 3 });
    expect(res.lines).toHaveLength(3);
    const firstMoves = res.lines.map((l) => l.pv[0]);
    expect(new Set(firstMoves).size).toBe(3);
    expect(res.lines.map((l) => l.multipv)).toEqual([1, 2, 3]);
  });

  it("стрим обновлений по мере углубления", async () => {
    const depths: number[] = [];
    await engine.search({ fen: START, depth: 10 }, (lines) => depths.push(lines[0].depth));
    expect(depths.length).toBeGreaterThan(3);
    expect(depths[depths.length - 1]).toBe(10);
  });

  it("новый поиск прерывает старый, лишние запросы не запускаются", async () => {
    const slow = engine.search({ fen: START, depth: 30 });
    const skipped = engine.search({ fen: START, depth: 30 });
    const last = engine.search({ fen: MATE_IN_1, depth: 6 });
    const [a, b, c] = await Promise.all([slow, skipped, last]);
    expect(a.cancelled).toBe(true);
    expect(b.cancelled).toBe(true);
    expect(c.cancelled).toBe(false);
    expect(c.bestMove).toBe("a1a8");
  });

  it("позиция без ходов → bestMove null", async () => {
    const res = await engine.search({ fen: "R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1", depth: 5 });
    expect(res.bestMove).toBeNull();
  });

  it("бот на каждом уровне делает легальный ход", async () => {
    for (const { level } of BOT_LEVELS) {
      const move = await chooseBotMove(engine, START, level, () => 0.99);
      const chess = new Chess(START);
      expect(() =>
        chess.move({ from: move!.slice(0, 2), to: move!.slice(2, 4), promotion: move![4] }),
      ).not.toThrow();
    }
  });

  it("бот 1-го уровня иногда ходит случайно (rng), сильный бот — нет", async () => {
    const random = await chooseBotMove(engine, MATE_IN_1, 1, () => 0); // 0 < 0.35 → случайный ход
    expect(random).not.toBeNull();
    const strong = await chooseBotMove(engine, MATE_IN_1, 10, () => 0);
    expect(strong).toBe("a1a8");
  });

  it("evaluatePosition: мат и пат считаются без движка", async () => {
    const mated = await evaluatePosition(engine, "R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1", 10);
    expect(mated).toMatchObject({ whiteWin: 100, whiteCp: 10000 });
    const stalemate = await evaluatePosition(engine, "k7/8/1Q6/8/8/8/8/K7 b - - 0 1", 10);
    expect(stalemate).toMatchObject({ whiteWin: 50, whiteCp: 0 });
  });

  it("разбор партии: зевок ферзя помечается, мат — лучший ход", async () => {
    // 1.e4 e5 2.Qh5 Nc6 3.Bc4 Nf6?? 4.Qxf7#  (детский мат)
    const moves = ["e2e4", "e7e5", "d1h5", "b8c6", "f1c4", "g8f6", "h5f7"];
    const progress: number[] = [];
    const review = await reviewGame(engine, START, moves, {
      depth: 10,
      onProgress: (done) => progress.push(done),
    });
    expect(progress).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(review.positions).toHaveLength(8);
    expect(review.moves).toHaveLength(7);
    const nf6 = review.moves[5];
    expect(nf6.san).toBe("Nf6");
    expect(nf6.cls).toBe("blunder");
    expect(nf6.bestSan).not.toBe("Nf6");
    const mate = review.moves[6];
    expect(mate.san).toBe("Qxf7#");
    expect(mate.cls).toBe("best");
    expect(review.accuracyWhite!).toBeGreaterThan(review.accuracyBlack!);
    expect(review.positions[7].whiteWin).toBe(100);
  });

  it("разбор можно отменить", async () => {
    const ctrl = new AbortController();
    const p = reviewGame(engine, START, ["e2e4", "e7e5", "g1f3"], {
      depth: 12,
      signal: ctrl.signal,
      onProgress: (done) => {
        if (done === 1) ctrl.abort();
      },
    });
    await expect(p).rejects.toThrow("Разбор отменён");
    // движок после отмены жив
    const res = await engine.search({ fen: MATE_IN_1, depth: 5 });
    expect(res.bestMove).toBe("a1a8");
  });
});

describe("UciEngine: отказ движка", () => {
  it("если движок молчит — ошибка по таймауту, а не вечное ожидание", async () => {
    const silent: EngineTransport = { send: () => undefined, subscribe: () => undefined, terminate: () => undefined };
    const engine = new UciEngine(silent, 200);
    await expect(engine.ready()).rejects.toBeInstanceOf(EngineError);
    await expect(engine.search({ fen: START, depth: 1 })).rejects.toBeInstanceOf(EngineError);
    expect(engine.isDead).toBe(true);
  });

  it("ошибка воркера роняет все ожидания", async () => {
    let fail: (e: Error) => void = () => undefined;
    const broken: EngineTransport = {
      send: () => undefined,
      subscribe: (_l, onError) => {
        fail = onError;
      },
      terminate: () => undefined,
    };
    const engine = new UciEngine(broken, 5000);
    setTimeout(() => fail(new EngineError("wasm упал")), 20);
    await expect(engine.ready()).rejects.toThrow("wasm упал");
  });
});
