import { LandingActions } from "@/widgets/app-header/landing-actions";
import { MiniBoard } from "@/widgets/decor/mini-board";
import { Logo } from "@/shared/ui/logo";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LocaleSwitcher } from "@/features/locale-switcher";

const FEATURES = [
  { icon: "📘", key: "f1" },
  { icon: "🎯", key: "f2" },
  { icon: "🤖", key: "f3" },
  { icon: "🔍", key: "f4" },
] as const;

export default async function HomePage() {
  const t = await getTranslations("landing");
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <div className="flex min-w-0 items-center gap-2">
          <LocaleSwitcher compact />
          <LandingActions />
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-4 py-10 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:py-16">
        <section>
          <p className="mb-4 inline-flex rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-brand-700">
            {t("badge")}
          </p>
          <h1 className="text-4xl font-bold leading-[1.1] tracking-tight text-ink sm:text-5xl">
            {t("titleStart")}
            <br />
            {t("titleEnd")} <span className="text-brand-600">{t("titleAccent")}</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted">
            {t("lead")}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/register"
              className="inline-flex h-12 items-center rounded-xl bg-brand-600 px-6 font-semibold text-white shadow-sm hover:bg-brand-700"
            >
              {t("startFree")}
            </Link>
            <Link
              href="/login"
              className="inline-flex h-12 items-center rounded-xl border border-line bg-card px-6 font-semibold text-ink hover:bg-brand-50"
            >
              {t("haveAccount")}
            </Link>
          </div>

          <ul className="mt-12 grid gap-4 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <li key={f.key} className="rounded-2xl border border-line bg-card p-4">
                <div className="text-2xl" aria-hidden>{f.icon}</div>
                <h2 className="mt-2 font-semibold text-ink">{t(`${f.key}Title`)}</h2>
                <p className="mt-1 text-sm text-muted">{t(`${f.key}Text`)}</p>
              </li>
            ))}
          </ul>
        </section>

        <div className="mx-auto w-full max-w-md lg:max-w-none">
          <MiniBoard />
          <p className="mt-3 text-center text-sm text-muted">
            {t("boardCaption")}
          </p>
        </div>
      </main>
    </div>
  );
}
