import { Chess } from "chess.js";

/** Линия движка (UCI) → SAN. Останавливается на первом некорректном ходе. */
export function pvToSan(fen: string, pv: readonly string[], max = 12): string[] {
  const chess = new Chess(fen);
  const out: string[] = [];
  for (const uci of pv.slice(0, max)) {
    try {
      out.push(chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san);
    } catch {
      break;
    }
  }
  return out;
}

/** «12. Nf3 Nc6 13. d4» — линия с номерами ходов, начиная с позиции fen. */
export function formatLine(fen: string, sans: readonly string[]): string {
  const [, turn, , , , full] = fen.split(" ");
  let n = Number(full) || 1;
  let white = turn !== "b";
  const parts: string[] = [];
  sans.forEach((san, i) => {
    if (white) parts.push(`${n}.`);
    else if (i === 0) parts.push(`${n}…`);
    parts.push(san);
    if (!white) n++;
    white = !white;
  });
  return parts.join(" ");
}

export function terminalStatus(fen: string): "checkmate" | "stalemate" | "draw" | null {
  const chess = new Chess(fen);
  if (chess.isCheckmate()) return "checkmate";
  if (chess.isStalemate()) return "stalemate";
  if (chess.isInsufficientMaterial() || chess.isDrawByFiftyMoves()) return "draw";
  return null;
}
