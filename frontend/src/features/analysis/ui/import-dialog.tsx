"use client";

import { useState } from "react";
import { treeFromPgn, type MoveTree } from "@/shared/lib/chess/move-tree";
import { validatePosition } from "@/shared/lib/chess/position";
import { Button } from "@/shared/ui/button";

interface Props {
  onClose: () => void;
  onLoadFen: (fen: string) => void;
  onLoadTree: (tree: MoveTree) => void;
}

/** Вставка FEN или PGN — определяем формат сами. */
export function ImportDialog({ onClose, onLoadFen, onLoadTree }: Props) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const value = text.trim();
    if (!value) return;
    const looksLikeFen = value.split("/").length === 8 && !value.includes("[") && !/\d\.\s/.test(value);
    if (looksLikeFen) {
      const checked = validatePosition(value);
      if (!checked.ok) return setError(checked.error);
      onLoadFen(checked.fen);
      return onClose();
    }
    const tree = treeFromPgn(value);
    if (!tree) return setError("Не удалось прочитать PGN. Проверьте, что ходы записаны правильно.");
    onLoadTree(tree);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-30 grid place-items-center bg-black/40 p-4" role="dialog" aria-label="Импорт позиции">
      <div className="w-full max-w-lg rounded-2xl bg-card p-5 shadow-2xl">
        <h2 className="text-lg font-bold text-ink">Загрузить позицию или партию</h2>
        <p className="mt-1 text-sm text-muted">Вставьте FEN или PGN</p>
        <textarea
          autoFocus
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
          rows={7}
          className="mt-3 w-full rounded-xl border border-line bg-paper p-3 font-mono text-xs text-ink outline-none focus:border-brand-500"
          placeholder={'1. e4 e5 2. Nf3 Nc6 …\nили\nrnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'}
          data-testid="import-text"
        />
        {error && <p className="mt-2 text-sm text-danger">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button onClick={submit} data-testid="import-submit">
            Загрузить
          </Button>
        </div>
      </div>
    </div>
  );
}
