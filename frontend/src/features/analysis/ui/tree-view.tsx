"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, type ReactNode } from "react";
import type { MoveTree, TreeNode } from "@/shared/lib/chess/move-tree";
import { cn } from "@/shared/lib/cn";
import type { NodeReview } from "../model/use-analysis";
import { ClassBadge } from "./move-classes";

interface Props {
  tree: MoveTree;
  currentId: string;
  onSelect: (id: string) => void;
  review?: Record<string, NodeReview> | null;
}

/** Ходы с вариантами: главная линия крупно, варианты в скобках. */
export function TreeView({ tree, currentId, onSelect, review }: Props) {
  const t = useTranslations("analysis");
  const activeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest" });
  }, [currentId]);

  const root = tree.nodes[tree.rootId];
  const [, rootTurn, , , , rootFull] = root.fen.split(" ");
  const startNumber = Number(rootFull) || 1;
  const blackFirst = rootTurn === "b";

  const label = (node: TreeNode, force: boolean): { number: string | null } => {
    const half = node.ply - 1 + (blackFirst ? 1 : 0);
    const n = startNumber + Math.floor(half / 2);
    const white = half % 2 === 0;
    if (white) return { number: `${n}.` };
    return { number: force ? `${n}…` : null };
  };

  const moveButton = (node: TreeNode, force: boolean, depth: number) => {
    const { number } = label(node, force);
    const active = node.id === currentId;
    const r = review?.[node.id];
    return (
      <span key={node.id} className="inline-flex items-center">
        {number && <span className="ml-1 text-muted tabular-nums">{number}</span>}
        <button
          ref={active ? activeRef : undefined}
          type="button"
          onClick={() => onSelect(node.id)}
          data-node-id={node.id}
          className={cn(
            "mx-0.5 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5",
            depth === 0 ? "font-semibold text-ink" : "text-muted",
            active ? "bg-brand-600 text-white" : "hover:bg-brand-50",
          )}
        >
          {node.san}
          {r && (r.cls === "inaccuracy" || r.cls === "mistake" || r.cls === "blunder") && (
            <ClassBadge cls={r.cls} />
          )}
        </button>
      </span>
    );
  };

  const renderLine = (parentId: string, force: boolean, depth: number): ReactNode[] => {
    const out: ReactNode[] = [];
    let parent = tree.nodes[parentId];
    let forceNumber = force;
    while (parent.children.length > 0) {
      const [mainId, ...vars] = parent.children;
      const main = tree.nodes[mainId];
      out.push(moveButton(main, forceNumber, depth));
      forceNumber = false;
      for (const vId of vars) {
        const v = tree.nodes[vId];
        out.push(
          <span
            key={`var-${vId}`}
            className={cn(
              "text-sm",
              depth === 0 ? "my-1 block border-l-2 border-line pl-2" : "inline",
            )}
          >
            <span className="text-muted">(</span>
            {moveButton(v, true, depth + 1)}
            {renderLine(vId, false, depth + 1)}
            <span className="text-muted">)</span>
          </span>,
        );
        forceNumber = true;
      }
      parent = main;
    }
    return out;
  };

  const content = renderLine(tree.rootId, true, 0);
  return (
    <div className="leading-7" data-testid="tree-view">
      {content.length ? content : <p className="text-sm text-muted">{t("makeMove")}</p>}
    </div>
  );
}
