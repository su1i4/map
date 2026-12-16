"use client";

import { Chess, type Square } from "chess.js";
import { useMemo, useState, type CSSProperties } from "react";
import { Chessboard, type Arrow } from "react-chessboard";
import { PromotionPicker } from "./promotion-picker";

export interface BoardMove {
  from: string;
  to: string;
  promotion?: "q" | "r" | "b" | "n";
}

export interface BoardArrow {
  from: string;
  to: string;
  color?: string;
}

interface ChessBoardProps {
  fen: string;
  orientation?: "white" | "black";
  /** Какой стороне разрешено ходить: обе, только белые/чёрные или никто */
  movable?: "both" | "w" | "b" | "none";
  /** Вернуть true, если ход принят */
  onMove?: (move: BoardMove) => boolean;
  lastMove?: { from: string; to: string } | null;
  arrows?: BoardArrow[];
  /** Дополнительная подсветка полей: поле → цвет (ошибка, подсказка) */
  highlights?: Record<string, string>;
  /** Клик по полю, когда ходить нельзя (задания «отметь поля», «поставь фигуру») */
  onSquareClick?: (square: string) => void;
  id?: string;
}

const COLORS = {
  last: "rgba(199, 154, 58, 0.45)",
  selected: "rgba(47, 122, 74, 0.55)",
  check: "radial-gradient(circle, rgba(220,38,38,.85) 0%, rgba(220,38,38,.45) 45%, transparent 75%)",
  dot: "radial-gradient(circle, rgba(15,42,25,.32) 22%, transparent 24%)",
  ring: "radial-gradient(circle, transparent 58%, rgba(15,42,25,.32) 60%)",
};

export function ChessBoard({
  fen,
  orientation = "white",
  movable = "both",
  onMove,
  lastMove,
  arrows = [],
  highlights,
  onSquareClick,
  id = "board",
}: ChessBoardProps) {
  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return null;
    }
  }, [fen]);
  // Выделение привязано к позиции: после любого хода сбрасывается само.
  const [selection, setSelection] = useState<{ fen: string; square: Square } | null>(null);
  const [pending, setPending] = useState<{ fen: string; from: string; to: string } | null>(null);
  const selected = selection?.fen === fen ? selection.square : null;
  const promotion = pending?.fen === fen ? pending : null;

  const turn = chess?.turn() ?? "w";
  const canMoveNow =
    !!chess && !!onMove && movable !== "none" && (movable === "both" || movable === turn);

  const targets = useMemo(() => {
    if (!chess || !selected) return [];
    return chess.moves({ square: selected, verbose: true });
  }, [chess, selected]);

  const tryMove = (from: string, to: string): boolean => {
    if (!chess || !canMoveNow || !onMove) return false;
    const legal = chess
      .moves({ square: from as Square, verbose: true })
      .filter((m) => m.to === to);
    if (legal.length === 0) return false;
    setSelection(null);
    if (legal.some((m) => m.promotion)) {
      setPending({ fen, from, to });
      return false;
    }
    return onMove({ from, to });
  };

  const isOwnPiece = (pieceType: string | undefined): boolean =>
    !!pieceType && canMoveNow && pieceType[0] === turn;

  const squareStyles: Record<string, CSSProperties> = {};
  if (lastMove) {
    squareStyles[lastMove.from] = { background: COLORS.last };
    squareStyles[lastMove.to] = { background: COLORS.last };
  }
  if (chess?.inCheck()) {
    const [king] = chess.findPiece({ type: "k", color: turn });
    if (king) squareStyles[king] = { ...squareStyles[king], background: COLORS.check };
  }
  for (const [square, color] of Object.entries(highlights ?? {})) {
    squareStyles[square] = { ...squareStyles[square], background: color };
  }
  if (selected) squareStyles[selected] = { background: COLORS.selected };
  for (const m of targets) {
    const capture = !!chess?.get(m.to as Square);
    squareStyles[m.to] = {
      ...squareStyles[m.to],
      backgroundImage: capture ? COLORS.ring : COLORS.dot,
      cursor: "pointer",
    };
  }

  const boardArrows: Arrow[] = arrows.map((a) => ({
    startSquare: a.from,
    endSquare: a.to,
    color: a.color ?? "rgba(47, 122, 74, 0.8)",
  }));

  return (
    <div className="relative aspect-square w-full select-none" data-testid="chess-board">
      <Chessboard
        options={{
          id,
          position: fen,
          boardOrientation: orientation,
          allowDragging: canMoveNow,
          allowDragOffBoard: false,
          animationDurationInMs: 180,
          arrows: boardArrows,
          squareStyles,
          darkSquareStyle: { backgroundColor: "#769656" },
          lightSquareStyle: { backgroundColor: "#eeeed2" },
          boardStyle: { borderRadius: 12, boxShadow: "0 10px 30px rgba(0,0,0,.18)" },
          canDragPiece: ({ piece }) => isOwnPiece(piece.pieceType),
          onPieceDrag: ({ square }) => {
            if (square) setSelection({ fen, square: square as Square });
          },
          onPieceDrop: ({ sourceSquare, targetSquare }) =>
            targetSquare ? tryMove(sourceSquare, targetSquare) : false,
          onSquareClick: ({ square, piece }) => {
            if (!canMoveNow && onSquareClick) {
              onSquareClick(square);
              return;
            }
            if (selected && targets.some((m) => m.to === square)) {
              tryMove(selected, square);
              return;
            }
            if (piece && isOwnPiece(piece.pieceType)) {
              setSelection(selected === square ? null : { fen, square: square as Square });
              return;
            }
            setSelection(null);
          },
        }}
      />
      {promotion && (
        <PromotionPicker
          color={turn}
          onCancel={() => setPending(null)}
          onPick={(piece) => {
            setPending(null);
            onMove?.({ from: promotion.from, to: promotion.to, promotion: piece });
          }}
        />
      )}
    </div>
  );
}
