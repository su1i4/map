import { Chess, DEFAULT_POSITION, validateFen } from 'chess.js';

export { DEFAULT_POSITION };

export type GameResult = '*' | '1-0' | '0-1' | '1/2-1/2';
export type Termination =
  | 'checkmate'
  | 'stalemate'
  | 'threefold'
  | 'insufficient_material'
  | 'fifty_moves'
  | 'resignation';

const UCI_RE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

/**
 * Полная проверка позиции: формат FEN (chess.js) + то, что chess.js не ловит:
 * король стороны, которая НЕ ходит, не должен быть под шахом.
 */
export function validatePosition(
  fen: string,
): { ok: true; fen: string } | { ok: false; error: string } {
  const normalized = sanitizeCastling(fen.trim().replace(/\s+/g, ' '));
  const basic = validateFen(normalized);
  if (!basic.ok) return { ok: false, error: basic.error ?? 'Invalid FEN' };
  const game = new Chess(normalized);
  const opponent = game.turn() === 'w' ? 'b' : 'w';
  const [kingSquare] = game.findPiece({ type: 'k', color: opponent });
  if (kingSquare && game.isAttacked(kingSquare, game.turn())) {
    return { ok: false, error: 'Side not to move is in check' };
  }
  return { ok: true, fen: game.fen() };
}

/**
 * Убирает права на рокировку, которых не может быть при такой расстановке.
 * chess.js их пропускает, а движок на них ломается. Логика совпадает с фронтом.
 */
export function sanitizeCastling(fen: string): string {
  const parts = fen.split(' ');
  if (parts.length < 3) return fen;
  const rows = parts[0].split('/');
  if (rows.length !== 8) return fen;
  const at = (square: string): string | null => {
    const file = square.charCodeAt(0) - 97;
    const rank = Number(square[1]);
    let col = 0;
    for (const ch of rows[8 - rank] ?? '') {
      if (/\d/.test(ch)) col += Number(ch);
      else {
        if (col === file) return ch;
        col++;
      }
    }
    return null;
  };
  const allowed: Record<string, boolean> = {
    K: at('e1') === 'K' && at('h1') === 'R',
    Q: at('e1') === 'K' && at('a1') === 'R',
    k: at('e8') === 'k' && at('h8') === 'r',
    q: at('e8') === 'k' && at('a8') === 'r',
  };
  const rights = [...parts[2]].filter((c) => allowed[c]).join('');
  parts[2] = rights || '-';
  return parts.join(' ');
}

export interface ReplayResult {
  chess: Chess;
  sanMoves: string[];
  result: GameResult;
  termination: Termination | null;
}

/** Проигрывает партию с начальной позиции. Бросает ошибку на первом нелегальном ходе. */
export function replay(
  initialFen: string,
  uciMoves: readonly string[],
): ReplayResult {
  const chess = new Chess(initialFen);
  const sanMoves: string[] = [];
  uciMoves.forEach((uci, index) => {
    if (!UCI_RE.test(uci)) throw new IllegalMoveError(index, uci);
    if (chess.isGameOver()) throw new IllegalMoveError(index, uci);
    try {
      const move = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length === 5 ? uci[4] : undefined,
      });
      sanMoves.push(move.san);
    } catch {
      throw new IllegalMoveError(index, uci);
    }
  });
  return { chess, sanMoves, ...outcome(chess) };
}

export function outcome(chess: Chess): {
  result: GameResult;
  termination: Termination | null;
} {
  if (chess.isCheckmate()) {
    return {
      result: chess.turn() === 'w' ? '0-1' : '1-0',
      termination: 'checkmate',
    };
  }
  if (chess.isStalemate())
    return { result: '1/2-1/2', termination: 'stalemate' };
  if (chess.isInsufficientMaterial()) {
    return { result: '1/2-1/2', termination: 'insufficient_material' };
  }
  if (chess.isThreefoldRepetition())
    return { result: '1/2-1/2', termination: 'threefold' };
  if (chess.isDrawByFiftyMoves())
    return { result: '1/2-1/2', termination: 'fifty_moves' };
  return { result: '*', termination: null };
}

export class IllegalMoveError extends Error {
  constructor(
    readonly index: number,
    readonly move: string,
  ) {
    super(`Illegal move #${index + 1}: ${move}`);
  }
}
