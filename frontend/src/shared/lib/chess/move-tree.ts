import { Chess, DEFAULT_POSITION } from "chess.js";

export interface TreeNode {
  id: string;
  parentId: string | null;
  /** Позиция после хода (для корня — стартовая) */
  fen: string;
  san: string | null;
  uci: string | null;
  /** Номер полухода от начала дерева (корень — 0) */
  ply: number;
  /** children[0] — главная линия, остальные — варианты */
  children: string[];
}

export interface MoveTree {
  rootId: string;
  nodes: Record<string, TreeNode>;
}

export const ROOT_ID = "root";

/** Дерево неизменяемое: каждая операция возвращает новый объект — удобно для React. */
export function createTree(fen: string = DEFAULT_POSITION): MoveTree {
  return {
    rootId: ROOT_ID,
    nodes: {
      [ROOT_ID]: { id: ROOT_ID, parentId: null, fen, san: null, uci: null, ply: 0, children: [] },
    },
  };
}

/**
 * Сделать ход из узла. Если такой ход уже есть среди продолжений — просто переходим к нему.
 * Возвращает null, если ход нелегален.
 */
export function addMove(
  tree: MoveTree,
  parentId: string,
  move: string | { from: string; to: string; promotion?: string },
): { tree: MoveTree; nodeId: string } | null {
  const parent = tree.nodes[parentId];
  if (!parent) return null;
  const chess = new Chess(parent.fen);
  let played;
  try {
    played =
      typeof move === "string"
        ? chess.move(
            /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move)
              ? { from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] }
              : move,
          )
        : chess.move(move);
  } catch {
    return null;
  }
  const uci = played.from + played.to + (played.promotion ?? "");
  const existing = parent.children.find((id) => tree.nodes[id].uci === uci);
  if (existing) return { tree, nodeId: existing };

  const id = newId(tree);
  const node: TreeNode = {
    id,
    parentId,
    fen: chess.fen(),
    san: played.san,
    uci,
    ply: parent.ply + 1,
    children: [],
  };
  return {
    tree: {
      ...tree,
      nodes: {
        ...tree.nodes,
        [parentId]: { ...parent, children: [...parent.children, id] },
        [id]: node,
      },
    },
    nodeId: id,
  };
}

/** Путь от корня до узла (без корня). */
export function pathTo(tree: MoveTree, nodeId: string): TreeNode[] {
  const out: TreeNode[] = [];
  let cur: TreeNode | undefined = tree.nodes[nodeId];
  while (cur && cur.parentId !== null) {
    out.push(cur);
    cur = tree.nodes[cur.parentId];
  }
  return out.reverse();
}

/** Главное продолжение от узла (без самого узла). */
export function continuation(tree: MoveTree, nodeId: string): TreeNode[] {
  const out: TreeNode[] = [];
  let cur = tree.nodes[nodeId];
  while (cur && cur.children.length > 0) {
    cur = tree.nodes[cur.children[0]];
    out.push(cur);
  }
  return out;
}

/** Удалить узел вместе со всем, что после него. */
export function deleteNode(tree: MoveTree, nodeId: string): MoveTree {
  const node = tree.nodes[nodeId];
  if (!node || node.parentId === null) return tree;
  const nodes = { ...tree.nodes };
  const stack = [nodeId];
  while (stack.length) {
    const id = stack.pop()!;
    stack.push(...nodes[id].children);
    delete nodes[id];
  }
  const parent = nodes[node.parentId];
  nodes[node.parentId] = { ...parent, children: parent.children.filter((c) => c !== nodeId) };
  return { ...tree, nodes };
}

/** Сделать вариант главной линией (на своём уровне). */
export function promoteVariation(tree: MoveTree, nodeId: string): MoveTree {
  const node = tree.nodes[nodeId];
  if (!node || node.parentId === null) return tree;
  const parent = tree.nodes[node.parentId];
  if (parent.children[0] === nodeId) return tree;
  return {
    ...tree,
    nodes: {
      ...tree.nodes,
      [parent.id]: { ...parent, children: [nodeId, ...parent.children.filter((c) => c !== nodeId)] },
    },
  };
}

/** Дерево из линейной партии (ходы в UCI). Нелегальный ход — ошибка. */
export function treeFromMoves(fen: string, uciMoves: readonly string[]): MoveTree {
  let tree = createTree(fen);
  let cur = tree.rootId;
  for (const uci of uciMoves) {
    const res = addMove(tree, cur, uci);
    if (!res) throw new Error(`Нелегальный ход: ${uci}`);
    tree = res.tree;
    cur = res.nodeId;
  }
  return tree;
}

/**
 * Импорт PGN (главная линия). Варианты в скобках chess.js пропускает.
 * Возвращает null, если PGN не читается.
 */
export function treeFromPgn(pgn: string): MoveTree | null {
  const chess = new Chess();
  try {
    chess.loadPgn(pgn);
  } catch {
    return null;
  }
  const history = chess.history({ verbose: true });
  const startFen = history.length > 0 ? history[0].before : chess.fen();
  return treeFromMoves(
    startFen,
    history.map((m) => m.from + m.to + (m.promotion ?? "")),
  );
}

/** Экспорт в PGN со всеми вариантами. */
export function treeToPgn(tree: MoveTree, headers: Record<string, string> = {}): string {
  const root = tree.nodes[tree.rootId];
  const allHeaders: Record<string, string> = { Event: "ChessPath", ...headers };
  if (root.fen !== DEFAULT_POSITION) {
    allHeaders.SetUp = "1";
    allHeaders.FEN = root.fen;
  }
  if (!allHeaders.Result) allHeaders.Result = "*";
  const head = Object.entries(allHeaders)
    .map(([k, v]) => `[${k} "${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"]`)
    .join("\n");

  const startMoveNumber = Number(root.fen.split(" ")[5] ?? "1") || 1;
  const startsWithBlack = root.fen.split(" ")[1] === "b";
  const moveLabel = (node: TreeNode, force: boolean): string => {
    // ply 1 = первый ход дерева; учитываем, что партия может начинаться с хода чёрных
    const offset = startsWithBlack ? 1 : 0;
    const halfMove = node.ply - 1 + offset;
    const number = startMoveNumber + Math.floor(halfMove / 2);
    const isWhite = halfMove % 2 === 0;
    if (isWhite) return `${number}. ${node.san}`;
    return force ? `${number}... ${node.san}` : node.san!;
  };

  const tokens: string[] = [];
  const writeLine = (parentId: string, forceNumber: boolean) => {
    let parent = tree.nodes[parentId];
    let force = forceNumber;
    while (parent.children.length > 0) {
      const [main, ...variations] = parent.children.map((id) => tree.nodes[id]);
      tokens.push(moveLabel(main, force));
      force = false;
      for (const v of variations) {
        tokens.push("(" + moveLabel(v, true));
        writeLine(v.id, false);
        tokens[tokens.length - 1] += ")";
        force = true;
      }
      parent = main;
    }
  };
  writeLine(tree.rootId, true);
  tokens.push(allHeaders.Result);
  return `${head}\n\n${wrap(tokens.join(" "), 80)}\n`;
}

function wrap(text: string, width: number): string {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if (line && line.length + 1 + w.length > width) {
      lines.push(line);
      line = w;
    } else {
      line = line ? `${line} ${w}` : w;
    }
  }
  if (line) lines.push(line);
  return lines.join("\n");
}

function newId(tree: MoveTree): string {
  let n = Object.keys(tree.nodes).length;
  while (tree.nodes[`n${n}`]) n++;
  return `n${n}`;
}
