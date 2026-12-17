"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { PROGRESS_EVENT, progressApi, type Achievement } from "@/entities/progress/api";
import { useAchievementText } from "@/entities/progress/i18n";

const SHOW_MS = 5000;

/**
 * Уведомления о новых достижениях. Проверяет при смене страницы и после событий прогресса
 * (решена задача, пройден урок, повторение), показывает по одному.
 */
export function AchievementToaster() {
  const pathname = usePathname();
  const [queue, setQueue] = useState<Achievement[]>([]);
  const checking = useRef(false);
  const t = useTranslations("progress");
  const tc = useTranslations("common");
  const achText = useAchievementText();

  const check = useCallback(async () => {
    if (checking.current) return;
    checking.current = true;
    try {
      const fresh = await progressApi.unseenAchievements();
      if (fresh.length) {
        setQueue((q) => [...q, ...fresh.filter((a) => !q.some((x) => x.code === a.code))]);
        await progressApi.markSeen(fresh.map((a) => a.code));
      }
    } catch {
      // не критично: покажем при следующей проверке
    } finally {
      checking.current = false;
    }
  }, []);

  useEffect(() => {
    // Проверка при переходе на другую страницу
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void check();
  }, [pathname, check]);

  useEffect(() => {
    const on = () => void setTimeout(() => void check(), 300);
    window.addEventListener(PROGRESS_EVENT, on);
    return () => window.removeEventListener(PROGRESS_EVENT, on);
  }, [check]);

  const current = queue[0];
  useEffect(() => {
    if (!current) return;
    const t = setTimeout(() => setQueue((q) => q.slice(1)), SHOW_MS);
    return () => clearTimeout(t);
  }, [current]);

  if (!current) return null;
  return (
    <div
      role="status"
      data-testid="achievement-toast"
      className="fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-3 rounded-2xl border border-gold/60 bg-card p-4 shadow-xl"
    >
      <span className="text-3xl" aria-hidden>
        {current.icon}
      </span>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-gold">{t("newAchievement")}</p>
        <p className="font-semibold text-ink">{achText(current).title}</p>
        <p className="text-xs text-muted">{achText(current).text}</p>
      </div>
      <button
        className="ml-2 self-start text-sm text-muted hover:text-ink"
        aria-label={tc("close")}
        onClick={() => setQueue((q) => q.slice(1))}
      >
        ✕
      </button>
    </div>
  );
}
