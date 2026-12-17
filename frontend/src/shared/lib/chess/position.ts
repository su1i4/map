import { Chess, validateFen } from "chess.js";

/** Коды ошибок позиции — текст на нужном языке в catalog.fen */
export type FenErrorCode =
  | "NO_WHITE_KING"
  | "NO_BLACK_KING"
  | "KINGS_COUNT"
  | "PAWN_ON_EDGE"
  | "CASTLING"
  | "EN_PASSANT"
  | "INVALID_FEN"
  | "SIDE_NOT_TO_MOVE_IN_CHECK";

export type PositionCheck = { ok: true; fen: string } | { ok: false; error: FenErrorCode };

/** Та же проверка, что на бэке: формат FEN + король не ходящей стороны не под шахом. */
export function validatePosition(fen: string): PositionCheck {
  const normalized = sanitizeCastling(fen.trim().replace(/\s+/g, " "));
  const basic = validateFen(normalized);
  if (!basic.ok) return { ok: false, error: translateFenError(basic.error ?? "") };
  const chess = new Chess(normalized);
  const opponent = chess.turn() === "w" ? "b" : "w";
  const [king] = chess.findPiece({ type: "k", color: opponent });
  if (king && chess.isAttacked(king, chess.turn())) {
    return {
      ok: false,
      error: "SIDE_NOT_TO_MOVE_IN_CHECK",
    };
  }
  return { ok: true, fen: chess.fen() };
}

/**
 * Убирает права на рокировку, которых не может быть при такой расстановке
 * (король не на e1/e8 или нет ладьи в углу). chess.js их пропускает, а движок на них ломается.
 */
export function sanitizeCastling(fen: string): string {
  const parts = fen.split(" ");
  if (parts.length < 3) return fen;
  const rows = parts[0].split("/");
  if (rows.length !== 8) return fen;
  const at = (square: string): string | null => {
    const file = square.charCodeAt(0) - 97;
    const rank = Number(square[1]);
    let col = 0;
    for (const ch of rows[8 - rank] ?? "") {
      if (/\d/.test(ch)) col += Number(ch);
      else {
        if (col === file) return ch;
        col++;
      }
    }
    return null;
  };
  const allowed: Record<string, boolean> = {
    K: at("e1") === "K" && at("h1") === "R",
    Q: at("e1") === "K" && at("a1") === "R",
    k: at("e8") === "k" && at("h8") === "r",
    q: at("e8") === "k" && at("a8") === "r",
  };
  const rights = [...parts[2]].filter((c) => allowed[c]).join("");
  parts[2] = rights || "-";
  return parts.join(" ");
}

function translateFenError(error: string): FenErrorCode {
  const e = error.toLowerCase();
  if (e.includes("missing white king")) return "NO_WHITE_KING";
  if (e.includes("missing black king")) return "NO_BLACK_KING";
  if (e.includes("too many white kings") || e.includes("too many black kings")) return "KINGS_COUNT";
  if (e.includes("pawn") && (e.includes("edge") || e.includes("first") || e.includes("last") || e.includes("rank"))) {
    return "PAWN_ON_EDGE";
  }
  if (e.includes("castling")) return "CASTLING";
  if (e.includes("en-passant") || e.includes("en passant")) return "EN_PASSANT";
  return "INVALID_FEN";
}

export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
export const EMPTY_BOARD_FEN = "8/8/8/8/8/8/8/8 w - - 0 1";
