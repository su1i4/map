"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { cn } from "@/shared/lib/cn";
import { BOT_LEVELS } from "@/shared/lib/engine/bot";
import { START_FEN } from "@/shared/lib/chess/position";
import { Button } from "@/shared/ui/button";
import { ChessBoard } from "@/shared/ui/chess/chess-board";
import type { GameSetup } from "../model/use-play-game";

interface Props {
  initialFen?: string;
  starting: boolean;
  onStart: (setup: GameSetup) => void;
}

const COLOR_OPTIONS = [
  { value: "w", key: "asWhite", icon: "♔" },
  { value: "random", key: "asRandom", icon: "🎲" },
  { value: "b", key: "asBlack", icon: "♚" },
] as const;

export function SetupPanel({ initialFen, starting, onStart }: Props) {
  const [level, setLevel] = useState(3);
  const t = useTranslations("play");
  const [color, setColor] = useState<GameSetup["color"]>("w");
  const customStart = initialFen && initialFen !== START_FEN;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="mx-auto w-full max-w-[560px]">
        <ChessBoard
          fen={initialFen ?? START_FEN}
          movable="none"
          orientation={color === "b" ? "black" : "white"}
          id="setup-board"
        />
        {customStart && (
          <p className="mt-3 text-center text-sm text-muted">{t("customStart")}</p>
        )}
      </div>

      <section className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-ink">{t("level")}</legend>
          <div className="grid grid-cols-5 gap-2">
            {BOT_LEVELS.map((l) => (
              <button
                key={l.level}
                type="button"
                onClick={() => setLevel(l.level)}
                aria-pressed={level === l.level}
                className={cn(
                  "h-11 rounded-xl border text-sm font-semibold transition-colors",
                  level === l.level
                    ? "border-brand-600 bg-brand-600 text-white"
                    : "border-line bg-card text-ink hover:bg-brand-50",
                )}
              >
                {l.level}
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm text-muted" data-testid="level-description">
            {t("levelInfo", { title: t(`levels.l${level}` as "levels.l1"), elo: BOT_LEVELS[level - 1].approxElo })}
          </p>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-ink">{t("playAs")}</legend>
          <div className="grid grid-cols-3 gap-2">
            {COLOR_OPTIONS.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setColor(c.value)}
                aria-pressed={color === c.value}
                className={cn(
                  "flex h-16 flex-col items-center justify-center rounded-xl border text-sm font-medium transition-colors",
                  color === c.value
                    ? "border-brand-600 bg-brand-50 text-brand-700"
                    : "border-line bg-card text-ink hover:bg-brand-50",
                )}
              >
                <span className="text-xl leading-none" aria-hidden>
                  {c.icon}
                </span>
                {t(c.key)}
              </button>
            ))}
          </div>
        </fieldset>

        <Button
          fullWidth
          loading={starting}
          onClick={() => onStart({ level, color, fen: customStart ? initialFen : undefined })}
          className="h-12 text-base"
        >
          {t("start")}
        </Button>
      </section>
    </div>
  );
}
