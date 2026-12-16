import type { Metadata } from "next";
import Link from "next/link";
import { cn } from "@/shared/lib/cn";
import { Greeting } from "./greeting";
import { RecentGames } from "./recent-games";
import { TodayPanel } from "./today-panel";

export const metadata: Metadata = { title: "Кабинет" };

const SECTIONS: { icon: string; title: string; text: string; href?: string }[] = [
  { icon: "📘", title: "Обучение", text: "Уроки по уровням: от ходов фигур до матов и тактики", href: "/learn" },
  { icon: "🎯", title: "Задачи", text: "Тактика по темам: маты, вилки, связки, жертвы, эндшпиль. Свой рейтинг", href: "/puzzles" },
  { icon: "🤖", title: "Игра с движком", text: "10 уровней сложности и старт с любой позиции", href: "/play" },
  { icon: "🔍", title: "Анализ", text: "Оценка, лучшие линии, разбор партии и точность", href: "/analysis" },
  { icon: "♟️", title: "Редактор позиций", text: "Расставьте любую позицию и сыграйте или разберите её", href: "/editor" },
  { icon: "📈", title: "Прогресс", text: "Серия, достижения, карта навыков и точность по стадиям", href: "/progress" },
  { icon: "🔁", title: "Повтор ошибок", text: "Задачи, задания уроков и ходы из партий, где вы ошиблись", href: "/review" },
  { icon: "⭐", title: "Избранное", text: "Сохранённые задачи, партии, позиции и уроки в коллекциях", href: "/favorites" },
];

export default function DashboardPage() {
  return (
    <div>
      <Greeting />
      <p className="mt-2 text-muted">Выберите, с чего начать сегодня</p>
      <TodayPanel />
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SECTIONS.map((s) => {
          const body = (
            <>
              {!s.href && (
                <span className="absolute right-4 top-4 rounded-full bg-paper px-2.5 py-0.5 text-xs font-medium text-muted">
                  Скоро
                </span>
              )}
              <div className="text-3xl" aria-hidden>
                {s.icon}
              </div>
              <h2 className="mt-3 text-lg font-semibold text-ink">{s.title}</h2>
              <p className="mt-1 text-sm text-muted">{s.text}</p>
            </>
          );
          const cls = cn(
            "relative block h-full rounded-2xl border border-line bg-card p-5",
            s.href && "transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-md",
            !s.href && "opacity-75",
          );
          return (
            <li key={s.title}>
              {s.href ? (
                <Link href={s.href} className={cls}>
                  {body}
                </Link>
              ) : (
                <div className={cls}>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
      <RecentGames />
    </div>
  );
}
