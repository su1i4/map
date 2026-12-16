import { sanitizeCastling } from "@/shared/lib/chess/position";

/** Расстановка: поле → фигура в формате react-chessboard ("wK", "bP"). */
export type Placement = Record<string, string>;

export interface EditorState {
  placement: Placement;
  turn: "w" | "b";
  castling: { K: boolean; Q: boolean; k: boolean; q: boolean };
}

const FILES = "abcdefgh";

export function placementFromFen(fen: string): Placement {
  const board = fen.split(" ")[0] ?? "";
  const rows = board.split("/");
  const out: Placement = {};
  rows.forEach((row, r) => {
    let file = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) {
        file += Number(ch);
        continue;
      }
      const square = `${FILES[file]}${8 - r}`;
      out[square] = (ch === ch.toUpperCase() ? "w" : "b") + ch.toUpperCase();
      file++;
    }
  });
  return out;
}

export function stateFromFen(fen: string): EditorState {
  const [, turn = "w", castling = "-"] = fen.split(" ");
  return {
    placement: placementFromFen(fen),
    turn: turn === "b" ? "b" : "w",
    castling: {
      K: castling.includes("K"),
      Q: castling.includes("Q"),
      k: castling.includes("k"),
      q: castling.includes("q"),
    },
  };
}

export function placementToBoard(p: Placement): string {
  const rows: string[] = [];
  for (let rank = 8; rank >= 1; rank--) {
    let row = "";
    let empty = 0;
    for (const f of FILES) {
      const piece = p[`${f}${rank}`];
      if (!piece) {
        empty++;
        continue;
      }
      if (empty) row += empty;
      empty = 0;
      const letter = piece[1];
      row += piece[0] === "w" ? letter.toUpperCase() : letter.toLowerCase();
    }
    if (empty) row += empty;
    rows.push(row);
  }
  return rows.join("/");
}

/** Какие рокировки вообще возможны при этой расстановке. */
export function possibleCastling(p: Placement): EditorState["castling"] {
  return {
    K: p.e1 === "wK" && p.h1 === "wR",
    Q: p.e1 === "wK" && p.a1 === "wR",
    k: p.e8 === "bK" && p.h8 === "bR",
    q: p.e8 === "bK" && p.a8 === "bR",
  };
}

export function stateToFen(s: EditorState): string {
  const rights = (["K", "Q", "k", "q"] as const).filter((c) => s.castling[c]).join("") || "-";
  return sanitizeCastling(`${placementToBoard(s.placement)} ${s.turn} ${rights} - 0 1`);
}

/** Поставить фигуру ("wQ") на поле. Работает и для «учебных» позиций без королей. */
export function putPiece(fen: string, square: string, piece: string): string {
  const parts = fen.split(" ");
  const p = placementFromFen(fen);
  p[square] = piece;
  parts[0] = placementToBoard(p);
  return parts.join(" ");
}
