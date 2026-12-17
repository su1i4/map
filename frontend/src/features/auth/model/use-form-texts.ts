"use client";

import { useTranslations } from "next-intl";
import { useLocaleTag } from "@/i18n/use-locale-tag";
import { formatLockedUntil, useErrorText } from "@/shared/lib/messages";
import type { FormError } from "./apply-server-errors";

/** Тексты ошибок формы на текущем языке. */
export function useFormTexts() {
  const errText = useErrorText();
  const t = useTranslations("auth");
  const tag = useLocaleTag();
  return {
    field: (code: string | undefined) => (code ? errText(code) : undefined),
    form: (e: FormError | null) => {
      if (!e) return null;
      const until = e.code === "ACCOUNT_LOCKED" ? formatLockedUntil(e.lockedUntil, tag) : null;
      return until ? `${errText(e.code)} ${t("lockedUntil", { time: until })}` : errText(e.code);
    },
  };
}
