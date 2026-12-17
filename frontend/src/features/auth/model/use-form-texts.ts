"use client";

import { useTranslations } from "next-intl";
import { useFormat } from "@/i18n/format";
import { useErrorText } from "@/shared/lib/messages";
import type { FormError } from "./apply-server-errors";

/** Тексты ошибок формы на текущем языке. */
export function useFormTexts() {
  const errText = useErrorText();
  const t = useTranslations("auth");
  const fmt = useFormat();
  return {
    field: (code: string | undefined) => (code ? errText(code) : undefined),
    form: (e: FormError | null) => {
      if (!e) return null;
      const until = e.code === "ACCOUNT_LOCKED" ? (typeof e.lockedUntil === "string" ? fmt.date(e.lockedUntil, "time") || null : null) : null;
      return until ? `${errText(e.code)} ${t("lockedUntil", { time: until })}` : errText(e.code);
    },
  };
}
