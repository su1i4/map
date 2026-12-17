import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { cn } from "@/shared/lib/cn";
import { Greeting } from "./greeting";
import { RecentGames } from "./recent-games";
import { TodayPanel } from "./today-panel";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("dashboard") };
}

const SECTIONS = [
  { icon: "📘", key: "sLearn", href: "/learn" },
  { icon: "🎯", key: "sPuzzles", href: "/puzzles" },
  { icon: "🤖", key: "sPlay", href: "/play" },
  { icon: "🔍", key: "sAnalysis", href: "/analysis" },
  { icon: "♟️", key: "sEditor", href: "/editor" },
  { icon: "📈", key: "sProgress", href: "/progress" },
  { icon: "🔁", key: "sReview", href: "/review" },
  { icon: "⭐", key: "sFavorites", href: "/favorites" },
] as const;

export default async function DashboardPage() {
  const t = await getTranslations("dashboard");
  return (
    <div>
      <Greeting />
      <p className="mt-2 text-muted">{t("subtitle")}</p>
      <TodayPanel />
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SECTIONS.map((s) => {
          const body = (
            <>
              {!s.href && (
                <span className="absolute right-4 top-4 rounded-full bg-paper px-2.5 py-0.5 text-xs font-medium text-muted">
                  {t("soon")}
                </span>
              )}
              <div className="text-3xl" aria-hidden>
                {s.icon}
              </div>
              <h2 className="mt-3 text-lg font-semibold text-ink">{t(`${s.key}Title`)}</h2>
              <p className="mt-1 text-sm text-muted">{t(`${s.key}Text`)}</p>
            </>
          );
          const cls = cn(
            "relative block h-full rounded-2xl border border-line bg-card p-5",
            s.href && "transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-md",
            !s.href && "opacity-75",
          );
          return (
            <li key={s.key}>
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
