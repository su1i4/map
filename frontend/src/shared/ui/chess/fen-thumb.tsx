import { cn } from "@/shared/lib/cn";

const GLYPH: Record<string, string> = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
/** U+FE0E — текстовое начертание, иначе ♟ на телефонах станет эмодзи. */
const TEXT_VS = "\uFE0E";

/** Лёгкая миниатюра позиции по FEN (без интерактивной доски) — для списков. */
export function FenThumb({
  fen,
  flipped = false,
  className,
}: {
  fen: string;
  flipped?: boolean;
  className?: string;
}) {
  const rows = parseBoard(fen);
  const cells = Array.from({ length: 64 }, (_, i) => {
    const r = flipped ? 7 - Math.floor(i / 8) : Math.floor(i / 8);
    const f = flipped ? 7 - (i % 8) : i % 8;
    return { piece: rows[r]?.[f] ?? null, dark: (r + f) % 2 === 1 };
  });
  return (
    <div
      aria-hidden
      className={cn("grid aspect-square grid-cols-8 grid-rows-8 overflow-hidden rounded-lg ring-1 ring-black/10", className)}
    >
      {cells.map((c, i) => (
        <div
          key={i}
          className={cn(
            "grid select-none place-items-center [container-type:size]",
            c.dark ? "bg-sq-dark" : "bg-sq-light",
          )}
        >
          {c.piece && (
            <span
              className={cn(
                "text-[96cqh] leading-none",
                c.piece === c.piece.toUpperCase()
                  ? "text-white [-webkit-text-stroke:0.7px_#1b1f1c] [paint-order:stroke_fill]"
                  : "text-ink",
              )}
            >
              {GLYPH[c.piece.toLowerCase()] + TEXT_VS}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

/** Ряды доски сверху вниз (8-я горизонталь первой), null — пустое поле. */
export function parseBoard(fen: string): (string | null)[][] {
  const placement = fen.split(" ")[0] ?? "";
  return placement.split("/").map((row) => {
    const out: (string | null)[] = [];
    for (const ch of row) {
      if (/\d/.test(ch)) for (let k = 0; k < Number(ch); k++) out.push(null);
      else out.push(ch);
    }
    return out;
  });
}
