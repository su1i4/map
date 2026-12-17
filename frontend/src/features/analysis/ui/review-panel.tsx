"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/shared/lib/cn";
import type { MoveClass } from "@/shared/lib/chess/eval";
import type { MoveTree } from "@/shared/lib/chess/move-tree";
import { Button } from "@/shared/ui/button";
import type { ReviewState } from "../model/use-analysis";
import { EvalGraph } from "./eval-graph";
import { ClassBadge } from "./move-classes";

interface Props {
  tree: MoveTree;
  currentId: string;
  review: ReviewState | null;
  progress: { done: number; total: number } | null;
  error: string | null;
  canReview: boolean;
  engineReady: boolean;
  onRun: () => void;
  onCancel: () => void;
  onSelect: (id: string) => void;
}

const SHOWN: MoveClass[] = ["best", "excellent", "good", "inaccuracy", "mistake", "blunder"];

export function ReviewPanel(p: Props) {
  const t = useTranslations("analysis");
  if (p.progress) {
    const pct = Math.round((p.progress.done / p.progress.total) * 100);
    return (
      <section className="rounded-2xl border border-line bg-card p-4" data-testid="review-panel">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold text-ink">{t("reviewing")}</span>
          <span className="tabular-nums text-muted">{pct}%</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper">
          <div className="h-full bg-brand-600 transition-[width]" style={{ width: `${pct}%` }} />
        </div>
        <Button variant="ghost" className="mt-2 h-8 px-2 text-xs" onClick={p.onCancel}>
          {t("cancel")}
        </Button>
      </section>
    );
  }

  if (!p.review) {
    return (
      <section className="rounded-2xl border border-line bg-card p-4" data-testid="review-panel">
        <p className="text-sm text-muted">
          {t("reviewHint")}
        </p>
        {p.error && <p className="mt-2 text-sm text-danger">{p.error}</p>}
        <Button
          className="mt-3 h-10 text-sm"
          fullWidth
          onClick={p.onRun}
          disabled={!p.canReview || !p.engineReady}
        >
          {t("reviewRun")}
        </Button>
      </section>
    );
  }

  const r = p.review;
  const counts = { w: emptyCounts(), b: emptyCounts() };
  r.nodeIds.forEach((id) => {
    const node = p.tree.nodes[id];
    const rev = r.byNode[id];
    if (!node || !rev) return;
    const color = colorOfNode(p.tree, id);
    counts[color][rev.cls]++;
  });
  const activeIndex = r.nodeIds.indexOf(p.currentId);
  const moments = r.nodeIds
    .map((id) => ({ id, rev: r.byNode[id], node: p.tree.nodes[id] }))
    .filter((m) => m.node && (m.rev.cls === "mistake" || m.rev.cls === "blunder"));

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-4" data-testid="review-panel">
      <div className="grid grid-cols-2 gap-2">
        <AccuracyCard title={t("white")} value={r.accuracyWhite} />
        <AccuracyCard title={t("black")} value={r.accuracyBlack} dark />
      </div>

      <EvalGraph
        evals={r.evals}
        activeIndex={activeIndex >= 0 ? activeIndex : null}
        onSelect={(i) => p.onSelect(r.nodeIds[i])}
      />

      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-muted">
            <th className="text-left font-medium">{t("moves")}</th>
            <th className="w-12 font-medium">{t("white")}</th>
            <th className="w-12 font-medium">{t("black")}</th>
          </tr>
        </thead>
        <tbody>
          {SHOWN.map((cls) => (
            <tr key={cls}>
              <td className="py-0.5">
                <span className="flex items-center gap-2">
                  <ClassBadge cls={cls} /> {t(`cls.${cls}`)}
                </span>
              </td>
              <td className="text-center tabular-nums">{counts.w[cls]}</td>
              <td className="text-center tabular-nums">{counts.b[cls]}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {moments.length > 0 && (
        <div>
          <h3 className="mb-1 text-sm font-semibold text-ink">{t("keyMoments")}</h3>
          <ul className="flex flex-col gap-1">
            {moments.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => p.onSelect(m.id)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-sm hover:bg-brand-50",
                    m.id === p.currentId && "bg-brand-50",
                  )}
                >
                  <ClassBadge cls={m.rev.cls} />
                  <span className="font-semibold">{m.node.san}</span>
                  {m.rev.bestSan && (
                    <span className="text-muted">{t("better", { san: m.rev.bestSan })}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Button variant="ghost" className="h-8 self-start px-2 text-xs" onClick={p.onRun} disabled={!p.engineReady}>
        {t("recompute")}
      </Button>
    </section>
  );
}

function AccuracyCard({ title, value, dark }: { title: string; value: number | null; dark?: boolean }) {
  const t = useTranslations("analysis");
  return (
    <div className={cn("rounded-xl p-3 text-center", dark ? "bg-ink text-white" : "bg-paper text-ink")}>
      <div className="text-xs opacity-70">{title}</div>
      <div className="text-2xl font-bold tabular-nums" data-testid={`accuracy-${dark ? "black" : "white"}`}>
        {value === null ? "—" : `${value.toFixed(1)}%`}
      </div>
      <div className="text-[11px] opacity-70">{t("accuracy")}</div>
    </div>
  );
}

function emptyCounts(): Record<MoveClass, number> {
  return { best: 0, excellent: 0, good: 0, book: 0, inaccuracy: 0, mistake: 0, blunder: 0 };
}

function colorOfNode(tree: MoveTree, id: string): "w" | "b" {
  const node = tree.nodes[id];
  const parent = node.parentId ? tree.nodes[node.parentId] : null;
  return parent?.fen.split(" ")[1] === "b" ? "b" : "w";
}
