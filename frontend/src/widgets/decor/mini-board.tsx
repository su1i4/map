import { cn } from "@/shared/lib/cn";

/**
 * Декоративная доска: финальная позиция мата Легаля
 * 1.e4 e5 2.Кf3 d6 3.Сc4 Сg4 4.Кc3 g6 5.Кxe5 Сxd1 6.Сxf7+ Крe7 7.Кd5#
 */
const POSITION: Record<string, string> = {
  a8: "♜", b8: "♞", d8: "♛", f8: "♝", g8: "♞", h8: "♜",
  a7: "♟", b7: "♟", c7: "♟", e7: "♚", f7: "♗", h7: "♟",
  d6: "♟", g6: "♟",
  d5: "♘", e5: "♘",
  e4: "♙",
  a2: "♙", b2: "♙", c2: "♙", d2: "♙", f2: "♙", g2: "♙", h2: "♙",
  a1: "♖", c1: "♗", d1: "♝", e1: "♔", h1: "♖",
};

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];

/** Белые рисуем теми же «залитыми» глифами, что и чёрные, — так они читаются на любом поле. */
const FILLED: Record<string, string> = {
  "♔": "♚", "♕": "♛", "♖": "♜", "♗": "♝", "♘": "♞", "♙": "♟",
};
/** U+FE0E — просим текстовое начертание, иначе ♟ на iOS/Android станет эмодзи. */
const TEXT_VS = "\uFE0E";

export function MiniBoard({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "grid aspect-square grid-cols-8 grid-rows-8 overflow-hidden rounded-2xl shadow-2xl ring-1 ring-black/10",
        className,
      )}
    >
      {Array.from({ length: 64 }, (_, i) => {
        const rank = 8 - Math.floor(i / 8);
        const file = FILES[i % 8];
        const dark = (Math.floor(i / 8) + (i % 8)) % 2 === 1;
        const piece = POSITION[`${file}${rank}`];
        const isWhite = piece ? "♔♕♖♗♘♙".includes(piece) : false;
        return (
          <div
            key={i}
            className={cn(
              "grid place-items-center select-none text-[clamp(18px,7vw,40px)] leading-none",
              dark ? "bg-sq-dark" : "bg-sq-light",
              file === "d" && rank === 5 && "bg-gold/80",
            )}
          >
            {piece && (
              <span
                className={cn(
                  isWhite
                    ? "text-white [text-shadow:0_0_1px_#1b1f1c,0_0_1px_#1b1f1c,0_1px_2px_rgba(0,0,0,.45)]"
                    : "text-ink",
                )}
              >
                {(FILLED[piece] ?? piece) + TEXT_VS}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
