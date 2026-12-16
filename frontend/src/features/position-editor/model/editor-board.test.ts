import { describe, expect, it } from "vitest";
import { START_FEN } from "@/shared/lib/chess/position";
import { placementFromFen, possibleCastling, stateFromFen, stateToFen } from "./editor-board";

describe("редактор: FEN ↔ расстановка", () => {
  it("стартовая позиция туда-обратно", () => {
    expect(stateToFen(stateFromFen(START_FEN))).toBe(START_FEN);
  });
  it("разбор фигур", () => {
    const p = placementFromFen("4k3/8/8/8/8/8/4P3/4K2R w K - 0 1");
    expect(p).toEqual({ e8: "bK", e2: "wP", e1: "wK", h1: "wR" });
  });
  it("невозможная рокировка не попадает в FEN", () => {
    const s = stateFromFen("4k3/8/8/8/8/8/8/4K3 w - - 0 1");
    s.castling = { K: true, Q: true, k: true, q: true };
    expect(stateToFen(s)).toBe("4k3/8/8/8/8/8/8/4K3 w - - 0 1");
    expect(possibleCastling(s.placement)).toEqual({ K: false, Q: false, k: false, q: false });
  });
  it("ход чёрных и пустые ряды", () => {
    const s = stateFromFen("8/8/8/3k4/8/8/8/K7 b - - 0 1");
    expect(stateToFen(s)).toBe("8/8/8/3k4/8/8/8/K7 b - - 0 1");
  });
});
