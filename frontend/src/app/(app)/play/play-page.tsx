"use client";

import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { gamesApi } from "@/entities/game/api";
import { PlayView, SetupPanel, usePlayGame } from "@/features/play-engine";
import { validatePosition } from "@/shared/lib/chess/position";
import { useEngine } from "@/shared/lib/engine/use-engine";
import { useErrorText } from "@/shared/lib/messages";
import { ErrorAlert } from "@/shared/ui/alert";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";

export function PlayPage() {
  const params = useSearchParams();
  const router = useRouter();
  const { engine, status, restart } = useEngine();
  const play = usePlayGame(engine, status === "ready");
  const t = useTranslations("play");
  const tg = useTranslations("game");
  const errText = useErrorText();

  const fenParam = params.get("fen");
  const gameParam = params.get("game");
  const checked = fenParam ? validatePosition(fenParam) : null;
  const [resumeState, setResumeState] = useState<"idle" | "loading" | "failed">(
    gameParam ? "loading" : "idle",
  );

  const { resume } = play;
  useEffect(() => {
    if (!gameParam) return;
    let alive = true;
    gamesApi
      .get(gameParam)
      .then((g) => {
        if (!alive) return;
        if (g.status === "finished") {
          router.replace(`/analysis?game=${g.id}`);
          return;
        }
        resume(g);
        setResumeState("idle");
      })
      .catch(() => alive && setResumeState("failed"));
    return () => {
      alive = false;
    };
  }, [gameParam, resume, router]);

  if (resumeState === "loading") return <FullScreenLoader />;

  if (play.game) {
    return <PlayView play={play} engineStatus={status} onRestartEngine={restart} />;
  }

  return (
    <div className="flex flex-col gap-4">
      {resumeState === "failed" && <ErrorAlert>{t("gameNotFound")}</ErrorAlert>}
      {checked && !checked.ok && (
        <ErrorAlert>{t("badFen", { error: tg(`fen.${checked.error}`) })}</ErrorAlert>
      )}
      {play.error && (
        <ErrorAlert>{play.error === "ENGINE_STOPPED" ? t("engineStopped") : errText(play.error)}</ErrorAlert>
      )}
      <SetupPanel
        initialFen={checked?.ok ? checked.fen : undefined}
        starting={play.starting}
        onStart={(setup) => void play.start(setup)}
      />
    </div>
  );
}
