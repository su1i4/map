"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { ApiError } from "@/shared/api/errors";
import { useErrorText } from "@/shared/lib/messages";
import { Button } from "@/shared/ui/button";
import { TextField } from "@/shared/ui/text-field";
import { positionsApi, type SavedPosition } from "../api";

interface Props {
  fen: string;
  onClose: () => void;
  onSaved: (p: SavedPosition) => void;
}

export function SavePositionDialog({ fen, onClose, onSaved }: Props) {
  const t = useTranslations("analysis");
  const tc = useTranslations("common");
  const errText = useErrorText();
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError(t("enterTitle"));
    setSaving(true);
    try {
      onSaved(await positionsApi.create({ fen, title: title.trim(), note: note.trim() || undefined }));
      onClose();
    } catch (err) {
      setError(errText(err instanceof ApiError ? err.code : "UNKNOWN_ERROR"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-30 grid place-items-center bg-black/40 p-4" role="dialog" aria-label={t("savePosition")}>
      <form onSubmit={submit} className="flex w-full max-w-md flex-col gap-3 rounded-2xl bg-card p-5 shadow-2xl">
        <h2 className="text-lg font-bold text-ink">{t("savePosition")}</h2>
        <TextField
          label={t("name")}
          value={title}
          maxLength={80}
          autoFocus
          onChange={(e) => {
            setTitle(e.target.value);
            setError(null);
          }}
          error={error ?? undefined}
          placeholder={t("namePlaceholder")}
        />
        <TextField
          label={t("note")}
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
        />
        <div className="mt-1 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {tc("cancel")}
          </Button>
          <Button type="submit" loading={saving}>
            {tc("save")}
          </Button>
        </div>
      </form>
    </div>
  );
}
