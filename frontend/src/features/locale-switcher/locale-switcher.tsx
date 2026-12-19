"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { LOCALE_COOKIE, LOCALE_NAMES, LOCALES, type Locale } from "@/i18n/config";
import { cn } from "@/shared/lib/cn";

/**
 * Переключатель языка: сохраняет выбор в cookie на год и перерисовывает страницу.
 * compact — короткие коды (RU/KY/EN) для тесной шапки на телефоне.
 */
export function LocaleSwitcher({ className, compact = false }: { className?: string; compact?: boolean }) {
  const locale = useLocale();
  const t = useTranslations("common");
  const router = useRouter();
  const [pending, start] = useTransition();

  const change = (next: Locale) => {
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    start(() => router.refresh());
  };

  return (
    <select
      value={locale}
      onChange={(e) => change(e.target.value as Locale)}
      aria-label={t("language")}
      disabled={pending}
      data-testid="locale-switcher"
      className={cn(
        "h-9 rounded-lg border border-line bg-card px-2 text-sm font-medium text-ink disabled:opacity-60",
        className,
      )}
    >
      {LOCALES.map((l) => (
        <option key={l} value={l}>
          {compact ? l.toUpperCase() : LOCALE_NAMES[l]}
        </option>
      ))}
    </select>
  );
}
