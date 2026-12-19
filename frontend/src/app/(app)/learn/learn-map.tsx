"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { learnApi } from "@/entities/lesson/api";
import { useLevelTitle } from "@/entities/lesson/i18n";
import type { LearnMap, LessonStatus } from "@/entities/lesson/types";
import { cn } from "@/shared/lib/cn";
import { ErrorAlert } from "@/shared/ui/alert";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";
import { BILLING_ENABLED } from "@/shared/config/billing";

const STATUS_ICON: Record<LessonStatus, string> = {
  completed: "✓",
  in_progress: "▶",
  available: "▶",
  locked: "🔒",
};

export function LearnMapView() {
  const [data, setData] = useState<LearnMap | null>(null);
  const [failed, setFailed] = useState(false);
  const t = useTranslations("learn");
  const levelTitle = useLevelTitle();

  useEffect(() => {
    let alive = true;
    learnApi
      .map()
      .then((m) => alive && setData(m))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  if (failed) return <ErrorAlert>{t("loadFailed")}</ErrorAlert>;
  if (!data) return <FullScreenLoader />;

  const all = data.levels.flatMap((l) => l.courses.flatMap((c) => c.lessons));
  const done = all.filter((l) => l.status === "completed").length;
  // Закрытые подпиской курсы не предлагаем как «следующий урок»
  const openLessons = data.levels.flatMap((l) =>
    l.courses.filter((c) => data.premium || !c.premium).flatMap((c) => c.lessons),
  );
  const current = openLessons.find((l) => l.status === "in_progress" || l.status === "available");

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-line bg-card p-5">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted">
            {t("doneOf", { done, total: all.length })}
          </p>
          <div className="mt-3 h-2.5 w-64 max-w-full overflow-hidden rounded-full bg-line">
            <div className="h-full bg-brand-600" style={{ width: `${all.length ? (done / all.length) * 100 : 0}%` }} />
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-xs text-muted">{t("xp")}</div>
            <div className="text-2xl font-bold tabular-nums text-ink" data-testid="xp">
              {data.xp} XP
            </div>
          </div>
          {current && (
            <Link
              href={`/learn/${current.slug}`}
              className="inline-flex h-12 items-center rounded-xl bg-brand-600 px-6 font-semibold text-white hover:bg-brand-700"
              data-testid="continue-learning"
            >
              {current.status === "in_progress" ? t("continue") : done ? t("nextLesson") : t("start")}
            </Link>
          )}
        </div>
      </section>

      {all.length === 0 && (
        <ErrorAlert>
          {t.rich("empty", { cmd: () => <code>npm run lessons:seed</code> })}
        </ErrorAlert>
      )}

      {data.levels.map((level) => (
        <section key={level.level}>
          <h2 className="text-lg font-bold text-ink">
            {t("levelLine", { level: level.level, title: levelTitle(level.level, level.title) })}
          </h2>
          <div className="mt-3 grid gap-4 lg:grid-cols-2">
            {level.courses.map((course) => {
              const cDone = course.lessons.filter((l) => l.status === "completed").length;
              const paywall = course.premium && !data.premium;
              return (
                <div
                  key={course.id}
                  className="min-w-0 rounded-2xl border border-line bg-card p-4"
                  data-testid="course-card"
                  data-premium={course.premium ? "1" : "0"}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-ink">
                        {course.title}
                        {BILLING_ENABLED && course.premium && (
                          <span className="ml-2 rounded-full bg-gold/20 px-2 py-0.5 align-middle text-[11px] font-semibold text-ink">
                            {t("premiumBadge")}
                          </span>
                        )}
                      </h3>
                      <p className="mt-0.5 text-sm text-muted">{course.description}</p>
                    </div>
                    <span className="shrink-0 text-xs tabular-nums text-muted">
                      {cDone}/{course.lessons.length}
                    </span>
                  </div>
                  <ol className="mt-3 flex flex-col gap-1">
                    {course.lessons.map((lesson, i) => {
                      const locked = lesson.status === "locked" || paywall;
                      const body = (
                        <>
                          <span
                            className={cn(
                              "grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold",
                              lesson.status === "completed" && "bg-brand-600 text-white",
                              (lesson.status === "available" || lesson.status === "in_progress") && "bg-brand-100 text-brand-700",
                              locked && "bg-paper text-muted",
                            )}
                            aria-hidden
                          >
                            {lesson.status === "completed" || locked ? STATUS_ICON[lesson.status] : i + 1}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className={cn("block truncate text-sm font-medium", locked ? "text-muted" : "text-ink")}>
                              {lesson.title}
                            </span>
                            <span className="block truncate text-xs text-muted">{lesson.summary}</span>
                          </span>
                          <span className="shrink-0 text-xs text-muted">
                            {lesson.status === "completed" ? `${lesson.bestScore}%` : `+${lesson.xp} XP`}
                          </span>
                        </>
                      );
                      return (
                        <li key={lesson.id} data-status={lesson.status} data-slug={lesson.slug}>
                          {locked ? (
                            <div
                              className="flex items-center gap-3 rounded-xl px-2 py-2 opacity-70"
                              title={paywall ? t("premiumCourse") : t("finishPrevious")}
                            >
                              {body}
                            </div>
                          ) : (
                            <Link href={`/learn/${lesson.slug}`} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-brand-50">
                              {body}
                            </Link>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                  {paywall && (
                    <Link href="/pricing" className="mt-2 inline-block text-sm font-semibold text-brand-600 hover:underline">
                      {t("openPremium")}
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
