"use client";

import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import type { Difficulty } from "@/entities/puzzle/api";
import { themeName } from "@/entities/puzzle/themes";
import { FavoriteButton } from "@/features/favorite-toggle";
import { TrainerView, usePuzzleTrainer, type TrainerMode } from "@/features/puzzle-trainer";

const DIFFICULTIES: Difficulty[] = ["easiest", "easier", "normal", "harder", "hardest"];

export function TrainPage() {
  const params = useSearchParams();
  const modeParam = params.get("mode");
  const themesParam = params.get("themes");
  const difficultyParam = params.get("difficulty");

  const mode = useMemo<TrainerMode>(() => {
    const difficulty = DIFFICULTIES.includes(difficultyParam as Difficulty)
      ? (difficultyParam as Difficulty)
      : "normal";
    if (modeParam === "daily") return { kind: "daily" };
    const themes = (themesParam ?? "")
      .split(",")
      .filter((t) => /^[A-Za-z0-9]{1,40}$/.test(t))
      .slice(0, 10);
    if (modeParam === "theme" && themes.length) return { kind: "theme", themes, difficulty };
    return { kind: "rated", difficulty };
  }, [modeParam, themesParam, difficultyParam]);

  const trainer = usePuzzleTrainer(mode);
  const title =
    mode.kind === "daily"
      ? "Задача дня"
      : mode.kind === "theme"
        ? mode.themes.map(themeName).join(", ")
        : "Рейтинговые задачи";

  return (
    <>
      <h1 className="sr-only">{title}</h1>
      <TrainerView
        t={trainer}
        title={title}
        extra={
          trainer.started && (
            <FavoriteButton key={trainer.started.puzzle.id} kind="puzzle" refId={trainer.started.puzzle.id} />
          )
        }
      />
    </>
  );
}
