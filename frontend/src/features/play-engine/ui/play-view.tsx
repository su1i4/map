"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { outcomeForUser } from "@/entities/game/api";
import { useErrorText } from "@/shared/lib/messages";
import { cn } from "@/shared/lib/cn";
import { getBotLevel } from "@/shared/lib/engine/bot";
import { Button } from "@/shared/ui/button";
import { ErrorAlert } from "@/shared/ui/alert";
import { ChessBoard } from "@/shared/ui/chess/chess-board";
import { MoveList } from "@/shared/ui/chess/move-list";
import { Spinner } from "@/shared/ui/spinner";
import type { usePlayGame } from "../model/use-play-game";

type PlayApi = ReturnType<typeof usePlayGame>;

interface Props {
  play: PlayApi;
  engineStatus: "loading" | "ready" | "error";
  onRestartEngine: () => void;
}


export function PlayView({ play, engineStatus, onRestartEngine }: Props) {
  const [orientationFlipped, setFlipped] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);
  const t = useTranslations("play");
  const tg = useTranslations("game");
  const errText = useErrorText();
  const game = play.game!;
  const level = getBotLevel(game.engineLevel);
  const baseOrientation = game.userColor === "w" ? "white" : "black";
  const orientation = orientationFlipped
    ? baseOrientation === "white"
      ? "black"
      : "white"
    : baseOrientation;
  const outcome = outcomeForUser(play.result, game.userColor);
  const startParts = game.initialFen.split(" ");

  const status = (() => {
    if (play.finished) return null;
    if (engineStatus === "loading") return t("loadingEngine");
    if (play.thinking) return t("botThinking");
    if (play.userTurn) return t("yourMove");
    return t("opponentMove");
  })();

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="mx-auto w-full max-w-[min(640px,calc(100dvh-170px))] min-w-[280px]">
        <PlayerBar
          name={t("botName", { level: level.level })}
          sub={`${t(`levels.l${level.level}` as "levels.l1")}, ~${level.approxElo}`}
          active={!play.finished && !play.userTurn}
        />
        <div className="my-2">
          <ChessBoard
            fen={play.fen!}
            orientation={orientation}
            movable={play.userTurn ? game.userColor : "none"}
            onMove={play.userMove}
            lastMove={play.lastMove}
            arrows={play.hint ? [{ ...play.hint, color: "rgba(199,154,58,.9)" }] : []}
            id="play-board"
          />
        </div>
        <PlayerBar name={t("you")} sub={game.userColor === "w" ? t("whiteSide") : t("blackSide")} active={play.userTurn} />
      </div>

      <aside className="flex flex-col gap-4">
        {engineStatus === "error" && (
          <ErrorAlert>
            {t("engineFailed")}{" "}
            <button className="font-semibold underline" onClick={onRestartEngine}>
              {t("restart")}
            </button>
          </ErrorAlert>
        )}
        {play.error && (
          <ErrorAlert>
            {play.error === "ENGINE_STOPPED" ? t("engineStopped") : errText(play.error)}{" "}
            <button className="font-semibold underline" onClick={play.clearError}>
              {tg("hide")}
            </button>
          </ErrorAlert>
        )}

        {play.finished && outcome ? (
          <div
            className={cn(
              "rounded-2xl border p-5",
              outcome === "win" && "border-brand-500/40 bg-brand-50",
              outcome === "loss" && "border-danger/20 bg-danger-bg",
              outcome === "draw" && "border-line bg-card",
            )}
            data-testid="game-result"
          >
            <p className="text-2xl font-bold text-ink">{tg(`outcome.${outcome}`)}</p>
            <p className="mt-1 text-sm text-muted">
              {play.result} · {play.termination ? tg(`termination.${play.termination}`) : ""}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href={`/analysis?game=${game.id}`}
                className="inline-flex h-10 items-center rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700"
              >
                {t("reviewGame")}
              </Link>
              <Button variant="secondary" className="h-10 text-sm" onClick={play.reset}>
                {t("newGame")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3">
            {(play.thinking || engineStatus === "loading") && <Spinner className="size-4 text-brand-600" />}
            <span className="font-semibold text-ink" data-testid="play-status">
              {status}
            </span>
          </div>
        )}

        <div className="rounded-2xl border border-line bg-card">
          <MoveList
            sans={play.sans}
            startMoveNumber={Number(startParts[5]) || 1}
            startsWithBlack={startParts[1] === "b"}
            className="max-h-64 min-h-24 p-2"
          />
        </div>

        {!play.finished && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
            <Button variant="secondary" className="text-sm" onClick={play.undo} disabled={play.moves.length === 0}>
              {t("undo")}
            </Button>
            <Button
              variant="secondary"
              className="text-sm"
              onClick={() => void play.requestHint()}
              loading={play.hintLoading}
              disabled={!play.userTurn || engineStatus !== "ready"}
            >
              {t("hint")}
            </Button>
            <Button variant="secondary" className="text-sm" onClick={() => setFlipped((f) => !f)}>
              {t("flip")}
            </Button>
            {confirmResign ? (
              <Button
                className="bg-danger text-sm hover:bg-danger/90"
                onClick={() => {
                  setConfirmResign(false);
                  void play.resign();
                }}
              >
                {t("confirmResign")}
              </Button>
            ) : (
              <Button variant="secondary" className="text-sm" onClick={() => setConfirmResign(true)}>
                {t("resign")}
              </Button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

function PlayerBar({ name, sub, active }: { name: string; sub: string; active: boolean }) {
  return (
    <div className="flex items-center gap-3 px-1">
      <span
        className={cn(
          "size-2.5 rounded-full",
          active ? "bg-brand-500 shadow-[0_0_0_4px] shadow-brand-100" : "bg-line",
        )}
        aria-hidden
      />
      <span className="font-semibold text-ink">{name}</span>
      <span className="text-sm text-muted">{sub}</span>
    </div>
  );
}
