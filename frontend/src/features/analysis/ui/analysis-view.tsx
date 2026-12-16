"use client";

import { UpgradeNotice } from "@/entities/billing/ui/upgrade-notice";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SavePositionDialog } from "@/entities/position/ui/save-position-dialog";
import { formatScore, winChance } from "@/shared/lib/chess/eval";
import { treeToPgn } from "@/shared/lib/chess/move-tree";
import { copyText } from "@/shared/lib/clipboard";
import { cn } from "@/shared/lib/cn";
import type { EngineStatus } from "@/shared/lib/engine/use-engine";
import { Button } from "@/shared/ui/button";
import { ChessBoard } from "@/shared/ui/chess/chess-board";
import { EvalBar } from "@/shared/ui/chess/eval-bar";
import { useToast } from "@/shared/ui/toast";
import { LIVE_DEPTH, type useAnalysis } from "../model/use-analysis";
import { EngineLines } from "./engine-lines";
import { ImportDialog } from "./import-dialog";
import { ReviewPanel } from "./review-panel";
import { TreeView } from "./tree-view";
import { ClassBadge, CLASS_META } from "./move-classes";

interface Props {
  a: ReturnType<typeof useAnalysis>;
  engineStatus: EngineStatus;
  onRestartEngine: () => void;
}

export function AnalysisView({ a, engineStatus, onRestartEngine }: Props) {
  const [dialog, setDialog] = useState<"import" | "save" | null>(null);
  const toast = useToast();
  const { nav } = a;

  // Клавиатура: ← → Home End
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (e.key === "ArrowLeft") nav.prev();
      else if (e.key === "ArrowRight") nav.next();
      else if (e.key === "Home") nav.start();
      else if (e.key === "End") nav.end();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nav]);

  const top = a.lines[0];
  const evalInfo = (() => {
    if (a.terminal === "checkmate") {
      const whiteWon = a.fen.split(" ")[1] === "b";
      return { win: whiteWon ? 100 : 0, label: "#" };
    }
    if (a.terminal) return { win: 50, label: "½" };
    if (!top || !a.engineOn) return { win: 50, label: "" };
    return { win: winChance(top.score), label: formatScore(top.score).replace("+", "") };
  })();

  const currentReview = a.review?.byNode[a.currentId];
  const bestArrow =
    a.engineOn && top?.pv[0] && !a.terminal
      ? [{ from: top.pv[0].slice(0, 2), to: top.pv[0].slice(2, 4), color: "rgba(47,122,74,.75)" }]
      : [];

  const copy = async (text: string, what: string) => {
    toast.show((await copyText(text)) ? `${what} скопирован` : "Не удалось скопировать");
  };
  const pgnHeaders: Record<string, string> = {};
  if (a.game) {
    pgnHeaders.Result = a.game.result;
    pgnHeaders.White = a.game.userColor === "w" ? "Вы" : `Бот ${a.game.engineLevel}`;
    pgnHeaders.Black = a.game.userColor === "b" ? "Вы" : `Бот ${a.game.engineLevel}`;
  }
  const encodedFen = encodeURIComponent(a.fen);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
      <div className="mx-auto w-full max-w-[min(680px,calc(100dvh-180px))] min-w-[280px]">
        <div className="flex gap-2 sm:gap-3">
          <EvalBar whiteWin={evalInfo.win} label={evalInfo.label} orientation={a.orientation} />
          <div className="min-w-0 flex-1">
            <ChessBoard
              fen={a.fen}
              orientation={a.orientation}
              movable="both"
              onMove={a.makeMove}
              lastMove={a.current.uci ? { from: a.current.uci.slice(0, 2), to: a.current.uci.slice(2, 4) } : null}
              arrows={bestArrow}
              id="analysis-board"
            />
          </div>
        </div>

        <div className="mt-3 grid grid-cols-5 gap-2" role="toolbar" aria-label="Навигация по ходам">
          <NavButton label="В начало" onClick={nav.start}>⏮</NavButton>
          <NavButton label="Назад" onClick={nav.prev}>◀</NavButton>
          <NavButton label="Вперёд" onClick={nav.next}>▶</NavButton>
          <NavButton label="В конец" onClick={nav.end}>⏭</NavButton>
          <NavButton label="Перевернуть доску" onClick={a.flip}>⇅</NavButton>
        </div>

        {currentReview && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-line bg-card px-3 py-2 text-sm" data-testid="move-verdict">
            <ClassBadge cls={currentReview.cls} />
            <span className="font-semibold text-ink">
              {a.current.san} — {CLASS_META[currentReview.cls].label.toLowerCase()}
            </span>
            {currentReview.bestSan && currentReview.cls !== "best" && (
              <span className="text-muted">· лучше было {currentReview.bestSan}</span>
            )}
          </div>
        )}
      </div>

      <aside className="flex min-w-0 flex-col gap-4">
        <EngineLines
          fen={a.fen}
          lines={a.lines}
          engineOn={a.engineOn}
          onToggle={a.setEngineOn}
          multiPv={a.multiPv}
          onMultiPv={a.setMultiPv}
          engineStatus={engineStatus}
          terminal={a.terminal}
          maxDepth={LIVE_DEPTH}
          paused={a.reviewProgress !== null}
          onPlayLine={(uci) => a.makeMove(uci)}
          onRestart={onRestartEngine}
        />

        <section className="rounded-2xl border border-line bg-card">
          <div className="max-h-72 overflow-y-auto p-3 text-sm">
            <TreeView tree={a.tree} currentId={a.currentId} onSelect={a.goTo} review={a.review?.byNode} />
          </div>
          {a.current.parentId !== null && (
            <div className="flex gap-1 border-t border-line px-2 py-1.5">
              <Button variant="ghost" className="h-8 px-2 text-xs" onClick={a.promote}>
                Сделать главной
              </Button>
              <Button variant="ghost" className="h-8 px-2 text-xs" onClick={a.removeFromHere}>
                Удалить с этого хода
              </Button>
            </div>
          )}
        </section>

        {a.reviewLimit && (
          <UpgradeNotice
            title="Бесплатные разборы на сегодня закончились"
            text="Живой анализ движком доступен без ограничений, а разбор всей партии — снова завтра или сразу с Premium."
          />
        )}
        <ReviewPanel
          tree={a.tree}
          currentId={a.currentId}
          review={a.review}
          progress={a.reviewProgress}
          error={a.reviewError}
          canReview={a.tree.nodes[a.tree.rootId].children.length > 0}
          engineReady={engineStatus === "ready"}
          onRun={() => void a.runReview()}
          onCancel={a.cancelReview}
          onSelect={a.goTo}
        />

        <section className="grid grid-cols-2 gap-2">
          <Button variant="secondary" className="text-sm" onClick={() => setDialog("import")}>
            Загрузить FEN/PGN
          </Button>
          <Button variant="secondary" className="text-sm" onClick={() => setDialog("save")}>
            Сохранить позицию
          </Button>
          <Button variant="secondary" className="text-sm" onClick={() => void copy(a.fen, "FEN")}>
            Копировать FEN
          </Button>
          <Button variant="secondary" className="text-sm" onClick={() => void copy(treeToPgn(a.tree, pgnHeaders), "PGN")}>
            Копировать PGN
          </Button>
          <LinkButton href={`/play?fen=${encodedFen}`} disabled={a.terminal !== null}>
            Играть отсюда
          </LinkButton>
          <LinkButton href={`/editor?fen=${encodedFen}`}>В редактор</LinkButton>
        </section>
      </aside>

      {dialog === "import" && (
        <ImportDialog
          onClose={() => setDialog(null)}
          onLoadFen={a.loadFen}
          onLoadTree={(t) => a.loadTree(t, "end")}
        />
      )}
      {dialog === "save" && (
        <SavePositionDialog
          fen={a.fen}
          onClose={() => setDialog(null)}
          onSaved={() => toast.show("Позиция сохранена")}
        />
      )}
      {toast.node}
    </div>
  );
}

function NavButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="h-11 rounded-xl border border-line bg-card text-lg text-ink hover:bg-brand-50 active:bg-brand-100"
    >
      {children}
    </button>
  );
}

function LinkButton({ href, disabled, children }: { href: string; disabled?: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : undefined}
      className={cn(
        "inline-flex h-11 items-center justify-center rounded-xl border border-line bg-card px-3 text-sm font-semibold text-ink hover:bg-brand-50",
        disabled && "pointer-events-none opacity-50",
      )}
    >
      {children}
    </Link>
  );
}
