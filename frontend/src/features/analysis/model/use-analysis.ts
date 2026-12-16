"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { billingApi } from "@/entities/billing/api";
import { gamesApi, type Game } from "@/entities/game/api";
import { ApiError } from "@/shared/api/errors";
import { errorMessage } from "@/shared/lib/messages";
import type { MoveClass } from "@/shared/lib/chess/eval";
import {
  addMove,
  continuation,
  createTree,
  deleteNode,
  pathTo,
  promoteVariation,
  treeFromMoves,
  type MoveTree,
} from "@/shared/lib/chess/move-tree";
import { START_FEN } from "@/shared/lib/chess/position";
import { playMoveSound, soundForSan } from "@/shared/lib/chess/sound";
import { terminalStatus } from "@/shared/lib/chess/san";
import type { SearchLine, UciEngine } from "@/shared/lib/engine/engine";
import { reviewGame, ReviewAbortedError } from "@/shared/lib/engine/review";
import type { BoardMove } from "@/shared/ui/chess/chess-board";

export const LIVE_DEPTH = 18;
export const REVIEW_DEPTH = 12;

export interface NodeReview {
  cls: MoveClass;
  accuracy: number | null;
  bestSan: string | null;
  /** Оценка после хода, белые, сантипешки */
  whiteCp: number;
}

export interface ReviewState {
  /** Узлы главной линии, к которым относится разбор */
  nodeIds: string[];
  byNode: Record<string, NodeReview>;
  accuracyWhite: number | null;
  accuracyBlack: number | null;
  /** Оценка после каждого хода главной линии (белые, сантипешки) */
  evals: number[];
}

export function useAnalysis(engine: UciEngine | null, engineReady: boolean) {
  const [tree, setTree] = useState<MoveTree>(() => createTree(START_FEN));
  const [currentId, setCurrentId] = useState<string>("root");
  const [flipped, setFlipped] = useState(false);
  const [engineOn, setEngineOn] = useState(true);
  const [multiPv, setMultiPv] = useState(2);
  const [live, setLive] = useState<{ fen: string; lines: SearchLine[] } | null>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [review, setReview] = useState<ReviewState | null>(null);
  const [reviewProgress, setReviewProgress] = useState<{ done: number; total: number } | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  /** Дневной лимит разборов исчерпан (бесплатный тариф) */
  const [reviewLimit, setReviewLimit] = useState(false);
  const reviewAbort = useRef<AbortController | null>(null);

  const current = tree.nodes[currentId] ?? tree.nodes[tree.rootId];
  const fen = current.fen;
  const terminal = useMemo(() => terminalStatus(fen), [fen]);
  const reviewing = reviewProgress !== null;

  // Живой анализ текущей позиции. Обновления складываем в кадр анимации, чтобы не дёргать React на каждую строку.
  useEffect(() => {
    // Во время разбора движок занят им — живой анализ просто не запускаем.
    // stop() тут вызывать нельзя: он отменил бы поиск самого разбора.
    if (reviewing) return;
    if (!engine || !engineReady || !engineOn || terminal) {
      engine?.stop();
      return;
    }
    let frame = 0;
    let latest: SearchLine[] | null = null;
    const flush = () => {
      frame = 0;
      if (latest) setLive({ fen, lines: latest });
    };
    engine
      .search({ fen, depth: LIVE_DEPTH, multiPv }, (lines) => {
        latest = lines;
        if (!frame) frame = requestAnimationFrame(flush);
      })
      .then((res) => {
        if (!res.cancelled) setLive({ fen, lines: res.lines });
      })
      .catch(() => setEngineOn(false));
    return () => {
      if (frame) cancelAnimationFrame(frame);
    };
  }, [engine, engineReady, engineOn, reviewing, terminal, fen, multiPv]);

  const lines = live?.fen === fen ? live.lines : [];

  const loadTree = useCallback((next: MoveTree, goTo: "start" | "end" = "start") => {
    reviewAbort.current?.abort();
    setTree(next);
    setReview(null);
    setReviewProgress(null);
    setReviewError(null);
    const main = continuation(next, next.rootId);
    setCurrentId(goTo === "end" && main.length ? main[main.length - 1].id : next.rootId);
  }, []);

  const loadFen = useCallback(
    (startFen: string) => {
      setGame(null);
      loadTree(createTree(startFen));
    },
    [loadTree],
  );

  const loadGame = useCallback(
    (g: Game) => {
      const t = treeFromMoves(g.initialFen, g.moves);
      setGame(g);
      setFlipped(g.userColor === "b");
      loadTree(t, "start");
      if (g.review && g.review.classes.length === g.moves.length) {
        const ids = continuation(t, t.rootId).map((n) => n.id);
        const byNode: Record<string, NodeReview> = {};
        ids.forEach((id, i) => {
          byNode[id] = {
            cls: g.review!.classes[i],
            accuracy: null,
            bestSan: null,
            whiteCp: g.review!.evals[i],
          };
        });
        setReview({
          nodeIds: ids,
          byNode,
          accuracyWhite: g.review.accuracyWhite,
          accuracyBlack: g.review.accuracyBlack,
          evals: g.review.evals,
        });
      }
    },
    [loadTree],
  );

  const makeMove = useCallback(
    (move: BoardMove | string): boolean => {
      const res = addMove(tree, currentId, move);
      if (!res) return false;
      const node = res.tree.nodes[res.nodeId];
      playMoveSound(soundForSan(node.san ?? "", terminalStatus(node.fen) !== null));
      setTree(res.tree);
      setCurrentId(res.nodeId);
      return true;
    },
    [tree, currentId],
  );

  const goTo = useCallback((id: string) => {
    setCurrentId((prev) => (tree.nodes[id] ? id : prev));
  }, [tree]);

  const nav = useMemo(
    () => ({
      start: () => setCurrentId(tree.rootId),
      prev: () => setCurrentId((id) => tree.nodes[id]?.parentId ?? id),
      next: () => setCurrentId((id) => tree.nodes[id]?.children[0] ?? id),
      end: () =>
        setCurrentId((id) => {
          const rest = continuation(tree, id);
          return rest.length ? rest[rest.length - 1].id : id;
        }),
    }),
    [tree],
  );

  const removeFromHere = useCallback(() => {
    if (current.parentId === null) return;
    const parentId = current.parentId;
    setTree((t) => deleteNode(t, current.id));
    setCurrentId(parentId);
    // главная линия могла поменяться — разбор больше не соответствует
    if (review?.nodeIds.includes(current.id)) setReview(null);
  }, [current, review]);

  const promote = useCallback(() => {
    setTree((t) => promoteVariation(t, currentId));
  }, [currentId]);

  const runReview = useCallback(async () => {
    if (!engine || reviewing) return;
    const main = continuation(tree, tree.rootId);
    if (main.length === 0) return;
    setReviewError(null);
    setReviewLimit(false);
    // Разбор списывается из дневного лимита до запуска движка
    try {
      await billingApi.useReview();
    } catch (e) {
      if (e instanceof ApiError && e.code === "DAILY_LIMIT_REACHED") setReviewLimit(true);
      else setReviewError(errorMessage(e instanceof ApiError ? e.code : "UNKNOWN_ERROR"));
      return;
    }
    const ctrl = new AbortController();
    reviewAbort.current = ctrl;
    setReviewProgress({ done: 0, total: main.length + 1 });
    try {
      const res = await reviewGame(
        engine,
        tree.nodes[tree.rootId].fen,
        main.map((n) => n.uci!),
        {
          depth: REVIEW_DEPTH,
          signal: ctrl.signal,
          onProgress: (done, total) => setReviewProgress({ done, total }),
        },
      );
      const byNode: Record<string, NodeReview> = {};
      main.forEach((n, i) => {
        const m = res.moves[i];
        byNode[n.id] = { cls: m.cls, accuracy: m.accuracy, bestSan: m.bestSan, whiteCp: m.whiteCp };
      });
      setReview({
        nodeIds: main.map((n) => n.id),
        byNode,
        accuracyWhite: res.accuracyWhite,
        accuracyBlack: res.accuracyBlack,
        evals: res.moves.map((m) => m.whiteCp),
      });
      // Партию с сервера сохраняем, если разбирали именно её ходы
      if (
        game &&
        game.status === "finished" &&
        main.length === game.moves.length &&
        main.every((n, i) => n.uci === game.moves[i])
      ) {
        await gamesApi
          .saveReview(game.id, {
            depth: REVIEW_DEPTH,
            accuracyWhite: res.accuracyWhite ?? 0,
            accuracyBlack: res.accuracyBlack ?? 0,
            classes: res.moves.map((m) => m.cls),
            evals: res.moves.map((m) => Math.round(m.whiteCp)),
            bestMoves: res.moves.map((m) => m.bestMove),
          })
          .catch(() => undefined);
      }
    } catch (e) {
      // Отмена пользователем — молча; всё остальное показываем.
      if (!ctrl.signal.aborted) {
        setReviewError(
          e instanceof ReviewAbortedError
            ? "Разбор прервался. Попробуйте ещё раз."
            : "Не удалось разобрать партию: движок перестал отвечать",
        );
      }
    } finally {
      if (reviewAbort.current === ctrl) {
        reviewAbort.current = null;
        setReviewProgress(null);
      }
    }
  }, [engine, reviewing, tree, game]);

  const cancelReview = useCallback(() => {
    reviewAbort.current?.abort();
    engine?.stop();
  }, [engine]);

  useEffect(() => () => reviewAbort.current?.abort(), []);

  const path = useMemo(() => pathTo(tree, currentId), [tree, currentId]);

  return {
    tree,
    current,
    currentId,
    fen,
    path,
    terminal,
    orientation: (flipped ? "black" : "white") as "white" | "black",
    flip: () => setFlipped((f) => !f),
    engineOn,
    setEngineOn,
    multiPv,
    setMultiPv,
    lines,
    game,
    review,
    reviewProgress,
    reviewError,
    reviewLimit,
    loadFen,
    loadGame,
    loadTree,
    makeMove,
    goTo,
    nav,
    removeFromHere,
    promote,
    runReview,
    cancelReview,
  };
}
