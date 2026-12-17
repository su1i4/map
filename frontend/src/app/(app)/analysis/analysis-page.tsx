"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { gamesApi } from "@/entities/game/api";
import { AnalysisView, useAnalysis } from "@/features/analysis";
import { FavoriteButton } from "@/features/favorite-toggle";
import { useLocaleTag } from "@/i18n/use-locale-tag";
import { validatePosition } from "@/shared/lib/chess/position";
import { useEngine } from "@/shared/lib/engine/use-engine";
import { ErrorAlert } from "@/shared/ui/alert";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";

export function AnalysisPage() {
  const t = useTranslations("analysis");
  const tg = useTranslations("game");
  const tag = useLocaleTag();
  const params = useSearchParams();
  const { engine, status, restart } = useEngine();
  const a = useAnalysis(engine, status === "ready");
  const gameId = params.get("game");
  const fenParam = params.get("fen");
  const [loading, setLoading] = useState(!!gameId);
  const [notice, setNotice] = useState<string | null>(null);

  const { loadGame, loadFen } = a;
  useEffect(() => {
    let alive = true;
    if (gameId) {
      gamesApi
        .get(gameId)
        .then((g) => alive && loadGame(g))
        .catch(() => alive && setNotice(t("gameNotFound")))
        .finally(() => alive && setLoading(false));
    } else if (fenParam) {
      const checked = validatePosition(fenParam);
      if (checked.ok) loadFen(checked.fen);
      else queueMicrotask(() => alive && setNotice(t("badFen", { error: tg(`fen.${checked.error}`) })));
    }
    return () => {
      alive = false;
    };
  }, [gameId, fenParam, loadGame, loadFen, t, tg]);

  if (loading) return <FullScreenLoader />;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="sr-only">{t("title")}</h1>
      {notice && <ErrorAlert>{notice}</ErrorAlert>}
      {a.game && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-card px-4 py-2 text-sm">
          <span className="text-muted">
            {t("gameInfo", { level: a.game.engineLevel, date: new Date(a.game.createdAt).toLocaleDateString(tag) })}
          </span>
          <span className="ml-auto">
            <FavoriteButton key={a.game.id} kind="game" refId={a.game.id} compact />
          </span>
        </div>
      )}
      <AnalysisView a={a} engineStatus={status} onRestartEngine={restart} />
    </div>
  );
}
