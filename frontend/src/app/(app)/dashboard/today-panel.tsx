"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { onboardingApi, progressApi, type Overview } from "@/entities/progress/api";
import { themeName } from "@/entities/puzzle/themes";

/** Сегодня: серия, повтор ошибок, рекомендации. Новичку — приглашение определить уровень. */
export function TodayPanel() {
  const [data, setData] = useState<Overview | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  useEffect(() => {
    let alive = true;
    progressApi
      .overview()
      .then((d) => alive && setData(d))
      .catch(() => undefined);
    onboardingApi
      .state()
      .then((s) => alive && setNeedsOnboarding(!s.onboarded))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="mt-6 flex flex-col gap-4">
      {needsOnboarding && (
        <Link
          href="/onboarding"
          data-testid="onboarding-banner"
          className="flex flex-wrap items-center gap-3 rounded-2xl border border-brand-500 bg-brand-50 p-4 hover:shadow-md"
        >
          <span className="text-2xl" aria-hidden>
            🎯
          </span>
          <span className="flex-1">
            <span className="block font-semibold text-ink">Определите свой уровень</span>
            <span className="text-sm text-muted">Подберём уроки и задачи: выбор пути или короткий тест из 8 задач</span>
          </span>
          <span className="font-semibold text-brand-700">Начать →</span>
        </Link>
      )}
      {data && (
        <div className="grid gap-3 sm:grid-cols-3" data-testid="today-panel">
          <Link href="/progress" className="rounded-2xl border border-line bg-card p-4 hover:border-brand-500">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Серия</p>
            <p className="mt-1 text-2xl font-bold text-ink" data-testid="today-streak">
              {data.streak.current > 0 ? `🔥 ${data.streak.current}` : "0"}
            </p>
            <p className="text-xs text-muted">
              {data.streak.activeToday ? "Сегодня уже занимались" : "Решите задачу, чтобы продлить"} · ур. {data.level.level}, {data.xp} XP
            </p>
          </Link>
          <Link
            href={data.reviews.due > 0 ? "/review" : "/progress"}
            className="rounded-2xl border border-line bg-card p-4 hover:border-brand-500"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Повтор ошибок</p>
            <p className="mt-1 text-2xl font-bold text-ink" data-testid="today-due">
              {data.reviews.due}
            </p>
            <p className="text-xs text-muted">{data.reviews.due > 0 ? "Пора повторить →" : "Сегодня всё повторено"}</p>
          </Link>
          {data.recommendations.find((r) => r.kind !== "review" && r.kind !== "streak") ? (
            (() => {
              const r = data.recommendations.find((x) => x.kind !== "review" && x.kind !== "streak")!;
              return (
                <Link href={r.href} className="rounded-2xl border border-line bg-card p-4 hover:border-brand-500">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">{r.title}</p>
                  <p className="mt-1 font-semibold text-ink">
                    {r.theme ? `${themeName(r.theme)}: ${r.text.toLowerCase()}` : r.text}
                  </p>
                </Link>
              );
            })()
          ) : (
            <Link href="/puzzles/train?mode=daily" className="rounded-2xl border border-line bg-card p-4 hover:border-brand-500">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Задача дня</p>
              <p className="mt-1 font-semibold text-ink">Решите задачу дня</p>
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
