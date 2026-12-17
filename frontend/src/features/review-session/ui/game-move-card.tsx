"use client";

import { useTranslations } from "next-intl";
import { Chess } from "chess.js";
import Link from "next/link";
import { useState } from "react";
import { reviewsApi, type ReviewAnswerResult, type ReviewItem } from "@/entities/progress/api";
import { ApiError } from "@/shared/api/errors";
import { playMoveSound, soundForSan } from "@/shared/lib/chess/sound";
import type { UciEngine } from "@/shared/lib/engine/engine";
import { evaluatePosition } from "@/shared/lib/engine/review";
import { useErrorText } from "@/shared/lib/messages";
import { ErrorAlert } from "@/shared/ui/alert";
import { ChessBoard, type BoardMove } from "@/shared/ui/chess/chess-board";
import { ResultNote } from "./result-note";

/** Ход засчитывается, если по оценке движка он хуже лучшего не больше чем на 3 п.п. шансов */
const ENGINE_TOLERANCE = 3;
const CHECK_DEPTH = 12;
const RED = "rgba(220, 38, 38, 0.55)";

interface Props {
  item: ReviewItem & { gameMove: NonNullable<ReviewItem["gameMove"]> };
  engine: UciEngine | null;
  engineReady: boolean;
  onDone: (correct: boolean) => void;
}

export function GameMoveCard({ item, engine, engineReady, onDone }: Props) {
  const t = useTranslations("review");
  const errText = useErrorText();
  const g = item.gameMove;
  const solver = g.fen.split(" ")[1] === "b" ? "b" : "w";
  const [fen, setFen] = useState(g.fen);
  const [last, setLast] = useState<{ from: string; to: string } | null>(null);
  const [phase, setPhase] = useState<"solving" | "checking" | "done">("solving");
  const [result, setResult] = useState<ReviewAnswerResult | null>(null);
  const [played, setPlayed] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onMove = (m: BoardMove): boolean => {
    if (phase !== "solving") return false;
    const chess = new Chess(g.fen);
    let san: string;
    try {
      san = chess.move({ from: m.from, to: m.to, promotion: m.promotion }).san;
    } catch {
      return false;
    }
    const uci = m.from + m.to + (m.promotion ?? "");
    playMoveSound(soundForSan(san, chess.isGameOver()));
    setFen(chess.fen());
    setLast({ from: m.from, to: m.to });
    setPlayed(uci);
    setPhase("checking");
    void check(uci, chess.fen());
    return true;
  };

  const check = async (uci: string, after: string) => {
    let engineOk: boolean | undefined;
    if (engine && engineReady) {
      try {
        const before = await evaluatePosition(engine, g.fen, CHECK_DEPTH);
        if (before.bestMove !== uci) {
          const res = await evaluatePosition(engine, after, CHECK_DEPTH);
          const win = (w: number) => (solver === "w" ? w : 100 - w);
          engineOk = win(before.whiteWin) - win(res.whiteWin) <= ENGINE_TOLERANCE;
        }
      } catch {
        engineOk = undefined; // движок недоступен — проверит сервер по лучшему ходу
      }
    }
    try {
      const res = await reviewsApi.answer(item.id, { uci, engineOk });
      setResult(res);
      setPhase("done");
      onDone(res.correct);
    } catch (e) {
      setError(e instanceof ApiError ? e.code : "UNKNOWN_ERROR");
      setFen(g.fen);
      setLast(null);
      setPhase("solving");
    }
  };

  const highlights: Record<string, string> = {};
  if (result && !result.correct && played) {
    highlights[played.slice(0, 2)] = RED;
    highlights[played.slice(2, 4)] = RED;
  }
  const arrows =
    result?.best && !result.correct
      ? [{ from: result.best.slice(0, 2), to: result.best.slice(2, 4), color: "rgba(47, 122, 74, 0.85)" }]
      : [];
  const moveNo = Math.ceil(g.ply / 2);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="mx-auto w-full max-w-[min(600px,calc(100dvh-220px))] min-w-[260px]">
        <ChessBoard
          fen={result && !result.correct ? g.fen : fen}
          orientation={solver === "w" ? "white" : "black"}
          movable={phase === "solving" ? solver : "none"}
          onMove={onMove}
          lastMove={result && !result.correct ? null : last}
          arrows={arrows}
          highlights={highlights}
          id="review-board"
        />
      </div>
      <aside className="flex flex-col gap-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("fromGame")}</p>
        <h2 className="text-xl font-bold text-ink">{t("findBetter")}</h2>
        <p className="text-sm text-muted">
          {t.rich("youPlayed", {
            move: `${moveNo}${solver === "w" ? "." : "…"} ${g.playedSan}`,
            cls: g.cls,
            side: solver,
            bad: (c) => <span className="font-semibold text-danger">{c}</span>,
          })}
        </p>
        {phase === "checking" && (
          <p className="text-sm text-muted" data-testid="review-checking">
            {engine && engineReady ? t("checkingEngine") : t("checking")}
          </p>
        )}
        {error && <ErrorAlert>{errText(error)}</ErrorAlert>}
        {result && (
          <ResultNote result={result}>
            {!result.correct && result.bestSan && (
              <>
                {t.rich("bestMove", { san: result.bestSan, b: (c) => <span className="font-semibold">{c}</span> })}
              </>
            )}
          </ResultNote>
        )}
        <Link href={`/analysis?game=${g.gameId}`} className="text-sm font-medium text-brand-600 hover:underline">
          {t("openGame")}
        </Link>
      </aside>
    </div>
  );
}
