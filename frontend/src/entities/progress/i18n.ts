"use client";

import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { catalog } from "@/i18n/catalog";
import { useThemeName } from "@/entities/puzzle/themes";
import type { Achievement, Phase, Recommendation } from "./api";

type AchCode = keyof typeof catalog.progress.ach;
const isAch = (c: string): c is AchCode => Object.prototype.hasOwnProperty.call(catalog.progress.ach, c);

/** Название и описание достижения на текущем языке (код приходит с сервера). */
export function useAchievementText() {
  const t = useTranslations("progress");
  return useCallback(
    (a: Pick<Achievement, "code" | "title" | "description">) =>
      isAch(a.code)
        ? { title: t(`ach.${a.code}.title`), text: t(`ach.${a.code}.text`) }
        : { title: a.title, text: a.description },
    [t],
  );
}

/** Заголовок и текст рекомендации на текущем языке. */
export function useRecommendationText() {
  const t = useTranslations("progress");
  const themeName = useThemeName();
  return useCallback(
    (r: Recommendation) => {
      const p = r.params ?? {};
      const title = t(`rec.${r.kind}.title`);
      switch (r.kind) {
        case "review":
          return { title, text: t("rec.review.text", { count: Number(p.count ?? 0) }) };
        case "lesson":
          return { title, text: t("rec.lesson.text", { title: String(p.title ?? r.text) }) };
        case "theme":
          return {
            title,
            text: t("rec.theme.text", { theme: themeName(String(p.theme ?? r.theme ?? "")), percent: Number(p.percent ?? 0) }),
          };
        case "phase":
          return {
            title,
            text: t("rec.phase.text", {
              phase: t(`phase.${(p.phase as Phase) ?? "middlegame"}`),
              accuracy: Number(p.accuracy ?? 0),
            }),
          };
        case "streak":
          return { title, text: t("rec.streak.text", { days: Number(p.days ?? 0) }) };
        default:
          return { title, text: t(`rec.${r.kind}.text`) };
      }
    },
    [t, themeName],
  );
}
