"use client";

import { useTranslations } from "next-intl";
import { useCallback } from "react";

const LEVELS = ["l0", "l1", "l2", "l3", "l4", "l5", "l6"] as const;

/** Название уровня программы на текущем языке (сервер присылает русское как запасное). */
export function useLevelTitle(): (level: number, fallback?: string) => string {
  const t = useTranslations("learn");
  return useCallback(
    (level: number, fallback?: string) => {
      const key = LEVELS[level];
      return key ? t(`levels.${key}`) : (fallback ?? String(level));
    },
    [t],
  );
}
