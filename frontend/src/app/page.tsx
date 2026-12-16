import { LandingActions } from "@/widgets/app-header/landing-actions";
import { MiniBoard } from "@/widgets/decor/mini-board";
import { Logo } from "@/shared/ui/logo";
import Link from "next/link";

const FEATURES = [
  { icon: "📘", title: "Уроки с нуля", text: "От ходов фигур до позиционной игры — 7 уровней с упражнениями на доске." },
  { icon: "🎯", title: "Задачи по темам", text: "Маты в 1–5 ходов, вилки, связки, жертвы, эндшпили. Свой рейтинг." },
  { icon: "🤖", title: "Игра с движком", text: "10 уровней сложности, старт с любой позиции, режим тренера." },
  { icon: "🔍", title: "Анализ ошибок", text: "Движок разбирает партию, ошибки уходят в повторение." },
];

export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <LandingActions />
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-4 py-10 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:py-16">
        <section>
          <p className="mb-4 inline-flex rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-brand-700">
            Шахматы шаг за шагом
          </p>
          <h1 className="text-4xl font-bold leading-[1.1] tracking-tight text-ink sm:text-5xl">
            От первого хода
            <br />
            до <span className="text-brand-600">уверенной игры</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted">
            Интерактивные уроки, тысячи задач и разбор ваших ошибок движком.
            Платформа сама подскажет, что тренировать дальше.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/register"
              className="inline-flex h-12 items-center rounded-xl bg-brand-600 px-6 font-semibold text-white shadow-sm hover:bg-brand-700"
            >
              Начать бесплатно
            </Link>
            <Link
              href="/login"
              className="inline-flex h-12 items-center rounded-xl border border-line bg-card px-6 font-semibold text-ink hover:bg-brand-50"
            >
              У меня есть аккаунт
            </Link>
          </div>

          <ul className="mt-12 grid gap-4 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <li key={f.title} className="rounded-2xl border border-line bg-card p-4">
                <div className="text-2xl" aria-hidden>{f.icon}</div>
                <h2 className="mt-2 font-semibold text-ink">{f.title}</h2>
                <p className="mt-1 text-sm text-muted">{f.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <div className="mx-auto w-full max-w-md lg:max-w-none">
          <MiniBoard />
          <p className="mt-3 text-center text-sm text-muted">
            Мат Легаля — одна из ловушек, которые вы разберёте в уроках
          </p>
        </div>
      </main>
    </div>
  );
}
