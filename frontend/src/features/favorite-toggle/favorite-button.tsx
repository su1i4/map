"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { favoritesApi, type FavoriteKind } from "@/entities/progress/api";
import { ApiError } from "@/shared/api/errors";
import { cn } from "@/shared/lib/cn";
import { useErrorText } from "@/shared/lib/messages";

interface Props {
  kind: FavoriteKind;
  refId: string;
  /** Известное заранее состояние (список избранного) — без запроса проверки */
  initial?: boolean;
  /** Только иконка (для карточек) */
  compact?: boolean;
  className?: string;
  onChange?: (favorite: boolean) => void;
}

/** Звёздочка «В избранное». Состояние проверяет сама, если не передано. */
export function FavoriteButton({ kind, refId, initial, compact = false, className, onChange }: Props) {
  const [fav, setFav] = useState<boolean | null>(initial ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = useTranslations("favorites");
  const errText = useErrorText();

  useEffect(() => {
    if (initial !== undefined) return;
    let alive = true;
    favoritesApi
      .check(kind, [refId])
      .then((ids) => alive && setFav(ids.includes(refId)))
      .catch(() => alive && setFav(false));
    return () => {
      alive = false;
    };
  }, [kind, refId, initial]);

  const toggle = async () => {
    if (fav === null || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (fav) await favoritesApi.remove(kind, refId);
      else await favoritesApi.add(kind, refId);
      setFav(!fav);
      onChange?.(!fav);
    } catch (e) {
      setError(e instanceof ApiError ? e.code : "UNKNOWN_ERROR");
    } finally {
      setBusy(false);
    }
  };

  const label = fav ? t("removeLabel") : t("add");
  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        onClick={() => void toggle()}
        disabled={fav === null || busy}
        aria-pressed={fav ?? false}
        aria-label={label}
        title={label}
        data-testid={`favorite-${kind}`}
        data-favorite={fav ? "1" : "0"}
        className={cn(
          "inline-flex items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold transition-colors disabled:opacity-60",
          compact ? "size-9" : "h-11 px-4",
          fav ? "border-gold bg-gold/15 text-ink" : "border-line bg-card text-muted hover:text-ink",
          className,
        )}
      >
        <span aria-hidden className={cn("text-base leading-none", fav ? "text-gold" : "")}>
          {fav ? "★" : "☆"}
        </span>
        {!compact && (fav ? t("inFavorites") : t("add"))}
      </button>
      {error && <span className="mt-1 text-xs text-danger">{errText(error)}</span>}
    </span>
  );
}
