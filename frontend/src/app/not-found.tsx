import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function NotFound() {
  const t = await getTranslations("common");
  return (
    <main className="grid flex-1 place-items-center px-4 py-20 text-center">
      <div>
        <p className="text-6xl" aria-hidden>♚</p>
        <h1 className="mt-4 text-2xl font-bold text-ink">{t("notFoundTitle")}</h1>
        <p className="mt-2 text-muted">{t("notFoundText")}</p>
        <Link href="/" className="mt-6 inline-flex h-11 items-center rounded-xl bg-brand-600 px-5 font-semibold text-white hover:bg-brand-700">
          {t("home")}
        </Link>
      </div>
    </main>
  );
}
