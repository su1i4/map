"use client";

import { useState } from "react";
import { ApiError } from "@/shared/api/errors";
import { errorMessage } from "@/shared/lib/messages";
import { Button } from "@/shared/ui/button";
import { TextField } from "@/shared/ui/text-field";
import { positionsApi, type SavedPosition } from "../api";

interface Props {
  fen: string;
  onClose: () => void;
  onSaved: (p: SavedPosition) => void;
}

export function SavePositionDialog({ fen, onClose, onSaved }: Props) {
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError("Введите название");
    setSaving(true);
    try {
      onSaved(await positionsApi.create({ fen, title: title.trim(), note: note.trim() || undefined }));
      onClose();
    } catch (err) {
      setError(errorMessage(err instanceof ApiError ? err.code : "UNKNOWN_ERROR"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-30 grid place-items-center bg-black/40 p-4" role="dialog" aria-label="Сохранить позицию">
      <form onSubmit={submit} className="flex w-full max-w-md flex-col gap-3 rounded-2xl bg-card p-5 shadow-2xl">
        <h2 className="text-lg font-bold text-ink">Сохранить позицию</h2>
        <TextField
          label="Название"
          value={title}
          maxLength={80}
          autoFocus
          onChange={(e) => {
            setTitle(e.target.value);
            setError(null);
          }}
          error={error ?? undefined}
          placeholder="Например: Мат ладьёй"
        />
        <TextField
          label="Заметка (необязательно)"
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
        />
        <div className="mt-1 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button type="submit" loading={saving}>
            Сохранить
          </Button>
        </div>
      </form>
    </div>
  );
}
