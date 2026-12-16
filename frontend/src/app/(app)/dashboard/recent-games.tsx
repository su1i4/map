"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  gamesApi,
  outcomeForUser,
  TERMINATION_TEXT,
  type GameSummary,
} from "@/entities/game/api";
import { cn } from "@/shared/lib/cn";

const OUTCOME = {
  win: { text: "Победа", cls: "bg-brand-100 text-brand-700" },
  loss: { text: "Поражение", cls: "bg-danger-bg text-danger" },
  draw: { text: "Ничья", cls: "bg-paper text-muted" },
} as const;

export function RecentGames() {
  const [games, setGames] = useState<GameSummary[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    gamesApi
      .list(10)
      .then((r) => alive && setGames(r.items))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <section className="mt-10">
      <h2 className="text-xl font-bold text-ink">Последние партии</h2>
      {failed ? (
        <p className="mt-3 text-sm text-danger">Не удалось загрузить партии</p>
      ) : games === null ? (
        <p className="mt-3 text-sm text-muted">Загрузка…</p>
      ) : games.length === 0 ? (
        <p className="mt-3 text-sm text-muted">
          Вы ещё не играли.{" "}
          <Link href="/play" className="font-semibold text-brand-600 hover:underline">
            Сыграть с ботом
          </Link>
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card" data-testid="recent-games">
          {games.map((g) => {
            const outcome = outcomeForUser(g.result, g.userColor);
            const href = g.status === "active" ? `/play?game=${g.id}` : `/analysis?game=${g.id}`;
            return (
              <li key={g.id}>
                <Link href={href} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-brand-50">
                  <span
                    className={cn(
                      "min-w-24 rounded-full px-2.5 py-0.5 text-center text-xs font-semibold",
                      outcome ? OUTCOME[outcome].cls : "bg-gold/20 text-ink",
                    )}
                  >
                    {outcome ? OUTCOME[outcome].text : "Не закончена"}
                  </span>
                  <span className="text-sm font-medium text-ink">
                    Бот {g.engineLevel} · {g.userColor === "w" ? "белыми" : "чёрными"}
                  </span>
                  <span className="text-sm text-muted">
                    {Math.ceil(g.moveCount / 2)} ход.
                    {g.termination ? ` · ${TERMINATION_TEXT[g.termination]}` : ""}
                  </span>
                  {g.accuracy !== null && (
                    <span className="text-sm text-muted">точность {g.accuracy.toFixed(1)}%</span>
                  )}
                  <span className="ml-auto text-xs text-muted">
                    {new Date(g.createdAt).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
