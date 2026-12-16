"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PHASE_NAMES, progressApi, type Overview } from "@/entities/progress/api";
import { themeName } from "@/entities/puzzle/themes";
import { ApiError } from "@/shared/api/errors";
import { cn } from "@/shared/lib/cn";
import { errorMessage } from "@/shared/lib/messages";
import { ErrorAlert } from "@/shared/ui/alert";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";
import { ActivityHeatmap, SkillRadar, Sparkline } from "@/widgets/progress-charts";

export function ProgressPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    progressApi
      .overview()
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(errorMessage(e instanceof ApiError ? e.code : "UNKNOWN_ERROR")));
    return () => {
      alive = false;
    };
  }, []);

  if (error) return <ErrorAlert>{error}</ErrorAlert>;
  if (!data) return <FullScreenLoader />;

  const unlocked = data.achievements.filter((a) => a.unlockedAt).length;
  const gamesTotal = data.games.finished;

  return (
    <div className="flex flex-col gap-6" data-testid="progress-page">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">Прогресс</h1>
          <p className="mt-1 text-muted">Опыт, серия, навыки и ошибки, к которым стоит вернуться</p>
        </div>
        <nav className="flex gap-2 text-sm">
          <Link href="/history" className="rounded-xl border border-line bg-card px-4 py-2 font-semibold text-ink hover:bg-brand-50">
            История
          </Link>
          <Link href="/favorites" className="rounded-xl border border-line bg-card px-4 py-2 font-semibold text-ink hover:bg-brand-50">
            Избранное
          </Link>
        </nav>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Уровень" testId="stat-level">
          <span className="text-3xl font-bold text-ink">{data.level.level}</span>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-line" title={`${data.level.current} из ${data.level.next} XP`}>
            <div className="h-full rounded-full bg-gold" style={{ width: `${(data.level.current / data.level.next) * 100}%` }} />
          </div>
          <p className="mt-1 text-xs text-muted">
            {data.xp} XP · до следующего {data.level.next - data.level.current}
          </p>
        </Stat>
        <Stat label="Серия дней" testId="stat-streak">
          <span className="text-3xl font-bold text-ink">
            {data.streak.current > 0 ? "🔥 " : ""}
            {data.streak.current}
          </span>
          <p className="mt-1 text-xs text-muted">
            {data.streak.activeToday ? "Сегодня уже занимались" : data.streak.current > 0 ? "Позанимайтесь сегодня, чтобы не прервать" : "Начните серию сегодня"}
            {" · "}рекорд {data.streak.best}
          </p>
        </Stat>
        <Stat label="Рейтинг задач" testId="stat-rating">
          <span className="text-3xl font-bold text-ink">
            {data.puzzles.rating}
            {data.puzzles.provisional && <span className="text-lg text-muted">?</span>}
          </span>
          <p className="mt-1 text-xs text-muted">
            Решено {data.puzzles.solved} из {data.puzzles.attempts}
          </p>
        </Stat>
        <Stat label="Повтор ошибок" testId="stat-reviews">
          <span className="text-3xl font-bold text-ink">{data.reviews.due}</span>
          <p className="mt-1 text-xs text-muted">
            к повторению · в работе {data.reviews.active} · выучено {data.reviews.mastered}
          </p>
          {data.reviews.due > 0 && (
            <Link href="/review" className="mt-2 inline-block text-sm font-semibold text-brand-600 hover:underline" data-testid="start-review">
              Повторить сейчас →
            </Link>
          )}
        </Stat>
      </section>

      {data.recommendations.length > 0 && (
        <section>
          <h2 className="text-lg font-bold text-ink">Что делать дальше</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="recommendations">
            {data.recommendations.map((r) => (
              <li key={r.kind}>
                <Link
                  href={r.href}
                  data-kind={r.kind}
                  className="block h-full rounded-2xl border border-line bg-card p-4 transition hover:-translate-y-0.5 hover:border-brand-500"
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">{r.title}</p>
                  <p className="mt-1 font-semibold text-ink">
                    {r.theme ? `${themeName(r.theme)}: ${r.text.toLowerCase()}` : r.text}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Card title="Активность">
        <ActivityHeatmap days={data.activity} from={data.activityFrom} today={data.today} />
        <p className="mt-2 text-xs text-muted">Задачи, уроки, партии и повторы за последние 17 недель</p>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Карта навыков">
          {data.skills.some((s) => s.attempts > 0) ? (
            <SkillRadar
              axes={data.skills.map((s) => ({ key: s.key, title: s.title, value: s.percent, attempts: s.attempts }))}
            />
          ) : (
            <Empty>Решите несколько задач — и здесь появится карта сильных и слабых сторон</Empty>
          )}
          {data.weakThemes.length > 0 && (
            <div className="mt-4">
              <p className="text-sm font-semibold text-ink">Слабые темы</p>
              <ul className="mt-2 flex flex-wrap gap-2" data-testid="weak-themes">
                {data.weakThemes.map((t) => (
                  <li key={t.theme}>
                    <Link
                      href={`/puzzles/train?mode=theme&themes=${t.theme}`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-danger-bg px-3 py-1 text-xs font-medium text-ink hover:underline"
                    >
                      {themeName(t.theme)} · {t.percent}%
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <div className="flex flex-col gap-6">
          <Card title="Рейтинг задач">
            <Sparkline values={data.puzzles.history} />
          </Card>
          <Card title="Точность в партиях по стадиям">
            {data.games.reviewed === 0 ? (
              <Empty>
                Сыграйте партию с ботом и запустите разбор в{" "}
                <Link href="/analysis" className="font-semibold text-brand-600 hover:underline">
                  анализе
                </Link>{" "}
                — здесь появится точность в дебюте, миттельшпиле и эндшпиле
              </Empty>
            ) : (
              <ul className="flex flex-col gap-3" data-testid="phases">
                {data.phases.map((p) => (
                  <li key={p.phase}>
                    <div className="flex justify-between text-sm">
                      <span className="font-medium text-ink">{PHASE_NAMES[p.phase]}</span>
                      <span className="tabular-nums text-muted">
                        {p.accuracy === null ? "нет ходов" : `${p.accuracy}%`}
                        {p.mistakes + p.blunders > 0 && ` · ошибок ${p.mistakes}, зевков ${p.blunders}`}
                      </span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-line">
                      <div
                        className={cn(
                          "h-full rounded-full",
                          (p.accuracy ?? 0) >= 85 ? "bg-brand-500" : (p.accuracy ?? 0) >= 70 ? "bg-gold" : "bg-danger",
                        )}
                        style={{ width: `${p.accuracy ?? 0}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-muted">
              Партий: {gamesTotal} · побед {data.games.wins} · поражений {data.games.losses} · ничьих {data.games.draws} ·
              разобрано {data.games.reviewed}
            </p>
          </Card>
          <Card title="Обучение">
            <p className="text-sm text-ink">
              Пройдено уроков: <span className="font-semibold">{data.lessons.completed}</span> из {data.lessons.total}
            </p>
            {data.lessons.next && (
              <Link href={`/learn/${data.lessons.next.slug}`} className="mt-2 inline-block text-sm font-semibold text-brand-600 hover:underline">
                Следующий урок: {data.lessons.next.title} →
              </Link>
            )}
          </Card>
        </div>
      </div>

      <Card title={`Достижения · ${unlocked} из ${data.achievements.length}`}>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="achievements">
          {data.achievements.map((a) => (
            <li
              key={a.code}
              data-code={a.code}
              data-unlocked={a.unlockedAt ? "1" : "0"}
              className={cn(
                "flex items-start gap-3 rounded-xl border p-3",
                a.unlockedAt ? "border-gold/50 bg-gold/10" : "border-line bg-paper opacity-60",
              )}
            >
              <span className={cn("text-2xl", !a.unlockedAt && "grayscale")} aria-hidden>
                {a.icon}
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">{a.title}</p>
                <p className="text-xs text-muted">{a.description}</p>
                {a.unlockedAt && (
                  <p className="mt-0.5 text-[11px] text-muted">{new Date(a.unlockedAt).toLocaleDateString("ru-RU")}</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function Stat({ label, children, testId }: { label: string; children: React.ReactNode; testId: string }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-5" data-testid={testId}>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-card p-5">
      <h2 className="mb-3 text-lg font-bold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-sm text-muted">{children}</p>;
}
