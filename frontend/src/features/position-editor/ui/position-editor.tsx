"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ChessboardProvider, Chessboard, SparePiece } from "react-chessboard";
import { positionsApi, type SavedPosition } from "@/entities/position/api";
import { favoritesApi } from "@/entities/progress/api";
import { FavoriteButton } from "@/features/favorite-toggle";
import { SavePositionDialog } from "@/entities/position/ui/save-position-dialog";
import { EMPTY_BOARD_FEN, START_FEN, validatePosition } from "@/shared/lib/chess/position";
import { copyText } from "@/shared/lib/clipboard";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/button";
import { useToast } from "@/shared/ui/toast";
import {
  possibleCastling,
  stateFromFen,
  stateToFen,
  type EditorState,
} from "@/shared/lib/chess/placement";

const WHITE = ["wK", "wQ", "wR", "wB", "wN", "wP"];
const BLACK = ["bK", "bQ", "bR", "bB", "bN", "bP"];
type Tool = string | "erase" | null;

export function PositionEditor({ initialFen }: { initialFen?: string }) {
  const te = useTranslations("editor");
  const tc = useTranslations("common");
  const tg = useTranslations("game");
  const [state, setState] = useState<EditorState>(() => stateFromFen(initialFen ?? START_FEN));
  const [orientation, setOrientation] = useState<"white" | "black">("white");
  const [tool, setTool] = useState<Tool>(null);
  const [fenInput, setFenInput] = useState<string | null>(null);
  const [fenError, setFenError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<SavedPosition[] | null>(null);
  /** id позиций в избранном (одна проверка на весь список) */
  const [favs, setFavs] = useState<Set<string> | null>(null);
  const toast = useToast();

  const fen = stateToFen(state);
  const check = useMemo(() => validatePosition(fen), [fen]);
  const allowed = possibleCastling(state.placement);
  const encoded = encodeURIComponent(fen);

  useEffect(() => {
    let alive = true;
    positionsApi
      .list()
      .then(async (list) => {
        if (!alive) return;
        setSaved(list);
        const ids = list.map((p) => p.id);
        const found: string[] = [];
        for (let i = 0; i < ids.length; i += 100) found.push(...(await favoritesApi.check("position", ids.slice(i, i + 100))));
        if (alive) setFavs(new Set(found));
      })
      .catch(() => alive && setSaved((s) => s ?? []));
    return () => {
      alive = false;
    };
  }, []);

  const setPlacement = (fn: (p: EditorState["placement"]) => EditorState["placement"]) =>
    setState((s) => ({ ...s, placement: fn({ ...s.placement }) }));

  const load = (f: string) => {
    setState(stateFromFen(f));
    setFenInput(null);
    setFenError(null);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <ChessboardProvider
        options={{
          id: "editor-board",
          position: fen,
          boardOrientation: orientation,
          allowDragOffBoard: true,
          animationDurationInMs: 0,
          darkSquareStyle: { backgroundColor: "#769656" },
          lightSquareStyle: { backgroundColor: "#eeeed2" },
          boardStyle: { borderRadius: 12, boxShadow: "0 10px 30px rgba(0,0,0,.18)" },
          onPieceDrop: ({ piece, sourceSquare, targetSquare }) => {
            setPlacement((p) => {
              if (!piece.isSparePiece) delete p[sourceSquare];
              if (targetSquare) p[targetSquare] = piece.pieceType;
              return p;
            });
            return true;
          },
          onSquareClick: ({ square, piece }) => {
            if (!tool) return;
            setPlacement((p) => {
              if (tool === "erase" || piece?.pieceType === tool) delete p[square];
              else p[square] = tool;
              return p;
            });
          },
        }}
      >
        <div className="mx-auto flex w-full max-w-[min(600px,calc(100dvh-370px))] min-w-[280px] flex-col gap-3">
          <Palette pieces={orientation === "white" ? BLACK : WHITE} tool={tool} onTool={setTool} />
          <div className="aspect-square w-full" data-testid="editor-board">
            <Chessboard />
          </div>
          <Palette pieces={orientation === "white" ? WHITE : BLACK} tool={tool} onTool={setTool} />
          <p className="text-center text-xs text-muted">
            {te("help")}
          </p>
        </div>
      </ChessboardProvider>

      <aside className="flex flex-col gap-4">
        <h1 className="text-2xl font-bold tracking-tight text-ink">{te("title")}</h1>

        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-4">
          <div>
            <span className="mb-1.5 block text-sm font-semibold text-ink">{te("turn")}</span>
            <div className="grid grid-cols-2 gap-2">
              {(["w", "b"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={state.turn === t}
                  onClick={() => setState((s) => ({ ...s, turn: t }))}
                  className={cn(
                    "h-10 rounded-xl border text-sm font-semibold",
                    state.turn === t ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line text-ink hover:bg-brand-50",
                  )}
                >
                  {t === "w" ? te("turnW") : te("turnB")}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="mb-1.5 block text-sm font-semibold text-ink">{te("castling")}</span>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
              {(
                [
                  ["K", te("castleK")],
                  ["Q", te("castleQ")],
                  ["k", te("castlek")],
                  ["q", te("castleq")],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className={cn("flex items-center gap-2", !allowed[key] && "opacity-40")}>
                  <input
                    type="checkbox"
                    className="size-4 accent-brand-600"
                    disabled={!allowed[key]}
                    checked={allowed[key] && state.castling[key]}
                    onChange={(e) =>
                      setState((s) => ({ ...s, castling: { ...s.castling, [key]: e.target.checked } }))
                    }
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Button variant="secondary" className="h-9 text-xs" onClick={() => load(START_FEN)}>
              {te("start")}
            </Button>
            <Button variant="secondary" className="h-9 text-xs" onClick={() => load(EMPTY_BOARD_FEN)}>
              {te("clear")}
            </Button>
            <Button
              variant="secondary"
              className="h-9 text-xs"
              onClick={() => setOrientation((o) => (o === "white" ? "black" : "white"))}
            >
              {te("flip")}
            </Button>
          </div>
        </section>

        <section className="flex flex-col gap-2 rounded-2xl border border-line bg-card p-4">
          <label htmlFor="fen-input" className="text-sm font-semibold text-ink">
            FEN
          </label>
          <div className="flex gap-2">
            <input
              id="fen-input"
              value={fenInput ?? fen}
              onChange={(e) => {
                setFenInput(e.target.value);
                setFenError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") (e.currentTarget.nextSibling as HTMLButtonElement | null)?.click();
              }}
              className="min-w-0 flex-1 rounded-xl border border-line bg-paper px-3 py-2 font-mono text-xs text-ink outline-none focus:border-brand-500"
              spellCheck={false}
            />
            <Button
              variant="secondary"
              className="h-9 px-3 text-xs"
              onClick={() => {
                if (fenInput === null) {
                  void copyText(fen).then((ok) => toast.show(ok ? te("fenCopied") : te("copyFailed")));
                  return;
                }
                const r = validatePosition(fenInput);
                if (!r.ok) return setFenError(tg(`fen.${r.error}`));
                load(r.fen);
              }}
            >
              {fenInput === null ? te("copy") : te("apply")}
            </Button>
          </div>
          {fenError && <p className="text-sm text-danger">{fenError}</p>}
          <p
            className={cn("text-sm font-medium", check.ok ? "text-brand-700" : "text-danger")}
            data-testid="position-status"
          >
            {check.ok ? te("valid") : `✕ ${tg(`fen.${check.error}`)}`}
          </p>
        </section>

        <section className="grid grid-cols-2 gap-2">
          <ActionLink href={`/analysis?fen=${encoded}`} disabled={!check.ok}>
            {te("analyse")}
          </ActionLink>
          <ActionLink href={`/play?fen=${encoded}`} disabled={!check.ok}>
            {te("playBot")}
          </ActionLink>
          <Button variant="secondary" className="col-span-2 text-sm" disabled={!check.ok} onClick={() => setSaving(true)}>
            {te("savePosition")}
          </Button>
        </section>

        <section className="rounded-2xl border border-line bg-card p-4">
          <h2 className="mb-2 text-sm font-semibold text-ink">{te("myPositions")}</h2>
          {saved === null ? (
            <p className="text-sm text-muted">{tc("loading")}</p>
          ) : saved.length === 0 ? (
            <p className="text-sm text-muted">{te("nothingSaved")}</p>
          ) : (
            <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto" data-testid="saved-positions">
              {saved.map((p) => (
                <li key={p.id} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => load(p.fen)}
                    className="min-w-0 flex-1 truncate rounded-lg px-2 py-1.5 text-left text-sm hover:bg-brand-50"
                    title={p.note || p.title}
                  >
                    {p.title}
                  </button>
                  {favs && (
                    <FavoriteButton
                      kind="position"
                      refId={p.id}
                      initial={favs.has(p.id)}
                      compact
                      className="size-8 rounded-lg"
                    />
                  )}
                  <button
                    type="button"
                    aria-label={te("deleteNamed", { name: p.title })}
                    className="rounded-lg px-2 py-1 text-sm text-muted hover:bg-danger-bg hover:text-danger"
                    onClick={() =>
                      void positionsApi
                        .remove(p.id)
                        .then(() => setSaved((list) => list?.filter((x) => x.id !== p.id) ?? null))
                        .catch(() => toast.show(te("deleteFailed")))
                    }
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>

      {saving && (
        <SavePositionDialog
          fen={fen}
          onClose={() => setSaving(false)}
          onSaved={(p) => {
            setSaved((list) => [p, ...(list ?? [])]);
            toast.show(te("saved"));
          }}
        />
      )}
      {toast.node}
    </div>
  );
}

function Palette({ pieces, tool, onTool }: { pieces: string[]; tool: Tool; onTool: (t: Tool) => void }) {
  const te = useTranslations("editor");
  return (
    <div className="flex items-center gap-1 rounded-xl border border-line bg-card p-1.5">
      {pieces.map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => onTool(tool === p ? null : p)}
          aria-pressed={tool === p}
          aria-label={te("piece", { p })}
          className={cn(
            "aspect-square min-w-0 flex-1 rounded-lg p-0.5",
            tool === p ? "bg-brand-100 ring-2 ring-brand-500" : "hover:bg-brand-50",
          )}
        >
          <SparePiece pieceType={p} />
        </button>
      ))}
      <button
        type="button"
        onClick={() => onTool(tool === "erase" ? null : "erase")}
        aria-pressed={tool === "erase"}
        aria-label={te("eraser")}
        title={te("eraser")}
        className={cn(
          "grid aspect-square min-w-0 flex-1 place-items-center rounded-lg text-lg",
          tool === "erase" ? "bg-brand-100 ring-2 ring-brand-500" : "hover:bg-brand-50",
        )}
      >
        ⌫
      </button>
    </div>
  );
}

function ActionLink({ href, disabled, children }: { href: string; disabled?: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : undefined}
      className={cn(
        "inline-flex h-11 items-center justify-center rounded-xl bg-brand-600 px-3 text-sm font-semibold text-white hover:bg-brand-700",
        disabled && "pointer-events-none opacity-50",
      )}
    >
      {children}
    </Link>
  );
}

