import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import {
  addMove,
  continuation,
  createTree,
  deleteNode,
  pathTo,
  promoteVariation,
  treeFromMoves,
  treeFromPgn,
  treeToPgn,
} from "../move-tree";
import { START_FEN, validatePosition } from "../position";

function play(tree: ReturnType<typeof createTree>, from: string, moves: string[]) {
  let t = tree;
  let cur = from;
  for (const m of moves) {
    const r = addMove(t, cur, m);
    if (!r) throw new Error(`illegal ${m}`);
    t = r.tree;
    cur = r.nodeId;
  }
  return { tree: t, nodeId: cur };
}

describe("дерево ходов", () => {
  it("ходы в SAN и UCI, путь и продолжение", () => {
    const { tree, nodeId } = play(createTree(), "root", ["e4", "e7e5", "Nf3"]);
    expect(pathTo(tree, nodeId).map((n) => n.san)).toEqual(["e4", "e5", "Nf3"]);
    expect(continuation(tree, "root").map((n) => n.uci)).toEqual(["e2e4", "e7e5", "g1f3"]);
    expect(tree.nodes[nodeId].ply).toBe(3);
  });

  it("нелегальный ход → null, повтор хода не создаёт дубль", () => {
    const t0 = createTree();
    expect(addMove(t0, "root", "e2e5")).toBeNull();
    const a = addMove(t0, "root", "e4")!;
    const b = addMove(a.tree, "root", "e2e4")!;
    expect(b.nodeId).toBe(a.nodeId);
    expect(b.tree.nodes.root.children).toHaveLength(1);
  });

  it("не мутирует исходное дерево", () => {
    const t0 = createTree();
    const copy = JSON.stringify(t0);
    addMove(t0, "root", "e4");
    expect(JSON.stringify(t0)).toBe(copy);
  });

  it("варианты, повышение, удаление", () => {
    const main = play(createTree(), "root", ["e4", "e5"]);
    const variant = play(main.tree, "root", ["d4", "d5"]);
    let tree = variant.tree;
    expect(tree.nodes.root.children).toHaveLength(2);
    const d4 = tree.nodes.root.children[1];
    tree = promoteVariation(tree, d4);
    expect(tree.nodes.root.children[0]).toBe(d4);
    expect(continuation(tree, "root").map((n) => n.san)).toEqual(["d4", "d5"]);
    tree = deleteNode(tree, d4);
    expect(tree.nodes.root.children).toHaveLength(1);
    expect(Object.keys(tree.nodes)).toHaveLength(3);
  });

  it("PGN с вариантами корректен и читается обратно chess.js", () => {
    const main = play(createTree(), "root", ["e4", "e5", "Nf3", "Nc6"]);
    const e4 = main.tree.nodes.root.children[0];
    const withVar = play(main.tree, e4, ["c5", "Nf3"]); // 1... c5 2. Nf3
    const withVar2 = play(withVar.tree, "root", ["d4"]);
    const pgn = treeToPgn(withVar2.tree, { White: "Я" });
    expect(pgn).toContain('[White "Я"]');
    expect(pgn).toContain("1. e4 (1. d4) 1... e5 (1... c5 2. Nf3) 2. Nf3 Nc6 *");
    const chess = new Chess();
    chess.loadPgn(pgn);
    expect(chess.history()).toEqual(["e4", "e5", "Nf3", "Nc6"]);
  });

  it("PGN с нестандартной позиции и ходом чёрных", () => {
    const fen = "4k3/8/8/8/8/8/4P3/4K3 b - - 0 40";
    const { tree } = play(createTree(fen), "root", ["Kd7", "e4"]);
    const pgn = treeToPgn(tree);
    expect(pgn).toContain('[FEN "4k3/8/8/8/8/8/4P3/4K3 b - - 0 40"]');
    expect(pgn).toContain("40... Kd7 41. e4 *");
    const chess = new Chess();
    chess.loadPgn(pgn);
    expect(chess.history()).toEqual(["Kd7", "e4"]);
  });

  it("импорт PGN (в том числе с вариантами и комментариями) и мусор", () => {
    const tree = treeFromPgn('[Event "x"]\n\n1. e4 {хорошо} e5 (1... c5) 2. Nf3 *');
    expect(tree).not.toBeNull();
    expect(continuation(tree!, "root").map((n) => n.san)).toEqual(["e4", "e5", "Nf3"]);
    expect(treeFromPgn("1. e4 e5 2. Ke3 Ke6 3. Qxx")).toBeNull();
  });

  it("treeFromMoves бросает на нелегальном ходе", () => {
    expect(() => treeFromMoves(START_FEN, ["e2e4", "e2e4"])).toThrow();
  });
});

describe("validatePosition", () => {
  it("принимает корректные и нормализует пробелы", () => {
    expect(validatePosition("  4k3/8/8/8/8/8/8/4K2R  w K - 0 1 ")).toEqual({
      ok: true,
      fen: "4k3/8/8/8/8/8/8/4K2R w K - 0 1",
    });
  });
  it("убирает невозможные права на рокировку", () => {
    expect(validatePosition("4k3/8/8/8/8/8/8/4K3 w KQkq - 0 1")).toEqual({
      ok: true,
      fen: "4k3/8/8/8/8/8/8/4K3 w - - 0 1",
    });
    expect(validatePosition("r3k3/8/8/8/8/8/8/4K2R w KQkq - 0 1")).toEqual({
      ok: true,
      fen: "r3k3/8/8/8/8/8/8/4K2R w Kq - 0 1",
    });
    expect(validatePosition(START_FEN)).toEqual({ ok: true, fen: START_FEN });
  });

  it.each([
    ["8/8/8/8/8/8/8/4K3 w - - 0 1", "NO_BLACK_KING"],
    ["4k3/8/8/8/8/8/8/8 w - - 0 1", "NO_WHITE_KING"],
    ["4k2R/8/8/8/8/8/8/4K3 w - - 0 1", "SIDE_NOT_TO_MOVE_IN_CHECK"],
    ["P3k3/8/8/8/8/8/8/4K3 w - - 0 1", "PAWN_ON_EDGE"],
  ])("%s → %s", (fen, code) => {
    const r = validatePosition(fen);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe(code);
  });
});
