"use client";

import { Chess } from "chess.js";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { outcomeForUser, type GameResult } from "@/entities/game/api";
import {
  favoritesApi,
  type CollectionInfo,
  type Favorite,
  type FavoriteKind,
} from "@/entities/progress/api";
import { useThemeName } from "@/entities/puzzle/themes";
import { useLocaleTag } from "@/i18n/use-locale-tag";
import { ApiError } from "@/shared/api/errors";
import { cn } from "@/shared/lib/cn";
import { useErrorText } from "@/shared/lib/messages";
import { Button } from "@/shared/ui/button";
import { ErrorAlert } from "@/shared/ui/alert";
import { FenThumb } from "@/shared/ui/chess/fen-thumb";

const KINDS: { key: FavoriteKind | ""; label: "kindAll" | "kindPuzzle" | "kindGame" | "kindPosition" | "kindLesson" }[] = [
  { key: "", label: "kindAll" },
  { key: "puzzle", label: "kindPuzzle" },
  { key: "game", label: "kindGame" },
  { key: "position", label: "kindPosition" },
  { key: "lesson", label: "kindLesson" },
];
const PAGE = 30;

export function FavoritesPage() {
  const [kind, setKind] = useState<FavoriteKind | "">("");
  const [collectionId, setCollectionId] = useState<string>("");
  const [items, setItems] = useState<Favorite[] | null>(null);
  const [total, setTotal] = useState(0);
  const [collections, setCollections] = useState<CollectionInfo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [newName, setNewName] = useState("");

  const t = useTranslations("favorites");
  const tc = useTranslations("common");
  const errText = useErrorText();
  const tp = useTranslations("history");
  const fail = (e: unknown) => setError(e instanceof ApiError ? e.code : "UNKNOWN_ERROR");

  const loadCollections = useCallback(() => {
    favoritesApi.collections().then(setCollections).catch(fail);
  }, []);

  useEffect(() => {
    loadCollections();
  }, [loadCollections]);

  useEffect(() => {
    let alive = true;
    favoritesApi
      .list({ kind: kind || undefined, collectionId: collectionId || undefined, limit: PAGE })
      .then((r) => {
        if (!alive) return;
        setItems(r.items);
        setTotal(r.total);
      })
      .catch((e) => alive && fail(e));
    return () => {
      alive = false;
    };
  }, [kind, collectionId]);

  const more = async () => {
    if (!items) return;
    try {
      const r = await favoritesApi.list({
        kind: kind || undefined,
        collectionId: collectionId || undefined,
        limit: PAGE,
        offset: items.length,
      });
      setItems([...items, ...r.items]);
      setTotal(r.total);
    } catch (e) {
      fail(e);
    }
  };

  const remove = async (f: Favorite) => {
    try {
      await favoritesApi.remove(f.kind, f.refId);
      setItems((list) => list?.filter((x) => x.id !== f.id) ?? null);
      setTotal((t) => t - 1);
      loadCollections();
    } catch (e) {
      fail(e);
    }
  };

  const toggleIn = async (f: Favorite, cid: string) => {
    const inside = f.collectionIds.includes(cid);
    try {
      if (inside) await favoritesApi.removeFromCollection(cid, f.id);
      else await favoritesApi.addToCollection(cid, f.id);
      setItems(
        (list) =>
          list
            ?.map((x) =>
              x.id === f.id
                ? { ...x, collectionIds: inside ? x.collectionIds.filter((c) => c !== cid) : [...x.collectionIds, cid] }
                : x,
            )
            // В режиме просмотра коллекции убранное из неё исчезает
            .filter((x) => !(inside && collectionId === cid && x.id === f.id)) ?? null,
      );
      loadCollections();
    } catch (e) {
      fail(e);
    }
  };

  const createCollection = async () => {
    const name = newName.trim();
    if (!name) return;
    try {
      await favoritesApi.createCollection(name);
      setNewName("");
      loadCollections();
    } catch (e) {
      fail(e);
    }
  };

  const renameCollection = async (c: CollectionInfo) => {
    const name = window.prompt(t("renamePrompt"), c.name)?.trim();
    if (!name || name === c.name) return;
    try {
      await favoritesApi.renameCollection(c.id, name);
      loadCollections();
    } catch (e) {
      fail(e);
    }
  };

  const deleteCollection = async (c: CollectionInfo) => {
    if (!window.confirm(t("deleteConfirm", { name: c.name }))) return;
    try {
      await favoritesApi.removeCollection(c.id);
      if (collectionId === c.id) setCollectionId("");
      loadCollections();
    } catch (e) {
      fail(e);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">{t("title")}</h1>
          <p className="mt-1 text-muted">{t("subtitle")}</p>
        </div>
        <Link href="/progress" className="text-sm font-medium text-muted hover:text-ink">
          {tp("backProgress")}
        </Link>
      </div>
      {error && (
        <ErrorAlert>
          {errText(error)}{" "}
          <button className="font-semibold underline" onClick={() => setError(null)}>
            {tc("hide")}
          </button>
        </ErrorAlert>
      )}

      <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">{t("collections")}</h2>
          <ul className="flex flex-col gap-1" data-testid="collections">
            <li>
              <button
                onClick={() => setCollectionId("")}
                className={cn(
                  "w-full rounded-lg px-3 py-2 text-left text-sm font-medium",
                  collectionId === "" ? "bg-brand-100 text-brand-700" : "text-ink hover:bg-brand-50",
                )}
              >
                {t("allFavorites")}
              </button>
            </li>
            {collections.map((c) => (
              <li key={c.id} className="group flex items-center gap-1">
                <button
                  onClick={() => setCollectionId(c.id)}
                  data-testid="collection-item"
                  className={cn(
                    "min-w-0 flex-1 truncate rounded-lg px-3 py-2 text-left text-sm font-medium",
                    collectionId === c.id ? "bg-brand-100 text-brand-700" : "text-ink hover:bg-brand-50",
                  )}
                >
                  {c.name} <span className="text-xs text-muted">{c.count}</span>
                </button>
                <button
                  className="rounded px-1.5 text-xs text-muted hover:text-ink"
                  aria-label={t("rename", { name: c.name })}
                  onClick={() => void renameCollection(c)}
                >
                  ✎
                </button>
                <button
                  className="rounded px-1.5 text-xs text-muted hover:text-danger"
                  aria-label={t("deleteNamed", { name: c.name })}
                  onClick={() => void deleteCollection(c)}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void createCollection();
            }}
          >
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              maxLength={60}
              placeholder={t("newCollection")}
              aria-label={t("newCollectionLabel")}
              data-testid="new-collection"
              className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-card px-3 text-sm text-ink"
            />
            <Button type="submit" variant="secondary" className="h-9 px-3 text-sm" disabled={!newName.trim()}>
              +
            </Button>
          </form>
        </aside>

        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-1" role="tablist">
            {KINDS.map((k) => (
              <button
                key={k.key}
                role="tab"
                aria-selected={kind === k.key}
                onClick={() => setKind(k.key)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-sm font-medium",
                  kind === k.key ? "bg-ink text-white" : "bg-card text-muted ring-1 ring-line hover:text-ink",
                )}
              >
                {t(k.label)}
              </button>
            ))}
          </div>
          {!items ? (
            <p className="text-sm text-muted">{tc("loading")}</p>
          ) : items.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line py-12 text-center text-sm text-muted" data-testid="favorites-empty">
              {t("empty")}
            </p>
          ) : (
            <>
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" data-testid="favorites">
                {items.map((f) => (
                  <FavoriteCard
                    key={f.id}
                    f={f}
                    collections={collections}
                    onRemove={() => void remove(f)}
                    onToggle={(cid) => void toggleIn(f, cid)}
                  />
                ))}
              </ul>
              {items.length < total && (
                <Button variant="secondary" onClick={() => void more()}>
                  {tc("showMore")}
                </Button>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function FavoriteCard({
  f,
  collections,
  onRemove,
  onToggle,
}: {
  f: Favorite;
  collections: CollectionInfo[];
  onRemove: () => void;
  onToggle: (collectionId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const t = useTranslations("favorites");
  const td = useTranslations("dashboard");
  const themeName = useThemeName();
  const tag = useLocaleTag();
  const view = describe(f, { t, td, themeName, tag });
  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-3" data-kind={f.kind}>
      <Link href={view.href} className="flex gap-3">
        {view.fen ? (
          <div className="w-24 shrink-0">
            <FenThumb fen={view.fen} flipped={view.flipped} />
          </div>
        ) : (
          <div className="grid w-24 shrink-0 place-items-center rounded-lg bg-paper text-3xl" aria-hidden>
            {view.icon}
          </div>
        )}
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{view.kindName}</p>
          <p className="mt-0.5 font-semibold text-ink">{view.title}</p>
          {view.subtitle && <p className="mt-0.5 line-clamp-2 text-xs text-muted">{view.subtitle}</p>}
        </div>
      </Link>
      <div className="flex items-center gap-2">
        <div className="relative">
          <button
            className="rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink hover:bg-brand-50"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            data-testid="collections-toggle"
          >
            {t("collectionsButton")}
            {f.collectionIds.length ? ` · ${f.collectionIds.length}` : ""}
          </button>
          {open && (
            <div className="absolute left-0 top-full z-20 mt-1 w-56 rounded-xl border border-line bg-card p-2 shadow-lg">
              {collections.length === 0 ? (
                <p className="p-2 text-xs text-muted">{t("createLeft")}</p>
              ) : (
                collections.map((c) => (
                  <label key={c.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-brand-50">
                    <input
                      type="checkbox"
                      checked={f.collectionIds.includes(c.id)}
                      onChange={() => onToggle(c.id)}
                    />
                    <span className="truncate">{c.name}</span>
                  </label>
                ))
              )}
            </div>
          )}
        </div>
        <button
          className="ml-auto rounded-lg px-2 py-1 text-xs font-medium text-muted hover:bg-danger-bg hover:text-danger"
          onClick={onRemove}
          data-testid="favorite-remove"
        >
          {t("remove")}
        </button>
      </div>
    </li>
  );
}

interface View {
  kindName: string;
  title: string;
  subtitle?: string;
  href: string;
  fen?: string;
  flipped?: boolean;
  icon?: string;
}

interface Tx {
  t: ReturnType<typeof useTranslations<"favorites">>;
  td: ReturnType<typeof useTranslations<"dashboard">>;
  themeName: (key: string) => string;
  tag: string;
}

function describe(f: Favorite, { t, td, themeName, tag }: Tx): View {
  const d = f.data;
  switch (f.kind) {
    case "puzzle": {
      const fen = afterSetup(String(d.fen), String(d.setupMove ?? ""));
      return {
        kindName: t("puzzle"),
        title: t("puzzleTitle", { rating: String(d.rating) }),
        subtitle: ((d.themes as string[]) ?? []).slice(0, 4).map(themeName).join(", "),
        href: `/analysis?fen=${encodeURIComponent(fen)}`,
        fen,
        flipped: fen.split(" ")[1] === "b",
      };
    }
    case "game": {
      const o = outcomeForUser(d.result as GameResult, d.userColor as "w" | "b");
      return {
        kindName: t("game"),
        title: t("gameTitle", { level: String(d.engineLevel), o: o ?? "none" }),
        subtitle: `${td("moves", { n: Math.ceil(Number(d.moveCount) / 2) })} · ${new Date(String(d.createdAt)).toLocaleDateString(tag)}`,
        href: d.status === "active" ? `/play?game=${f.refId}` : `/analysis?game=${f.refId}`,
        icon: "♟️",
      };
    }
    case "position":
      return {
        kindName: t("position"),
        title: String(d.title),
        subtitle: String(d.note ?? ""),
        href: `/editor?fen=${encodeURIComponent(String(d.fen))}`,
        fen: String(d.fen),
      };
    case "lesson":
      return {
        kindName: t("lesson"),
        title: String(d.title),
        subtitle: String(d.courseTitle ?? ""),
        href: `/learn/${String(d.slug)}`,
        icon: "📘",
      };
  }
}

/** Позиция, которую видит решающий: после подводящего хода соперника. */
function afterSetup(fen: string, setup: string): string {
  if (!setup) return fen;
  try {
    const c = new Chess(fen);
    c.move({ from: setup.slice(0, 2), to: setup.slice(2, 4), promotion: setup[4] });
    return c.fen();
  } catch {
    return fen;
  }
}
