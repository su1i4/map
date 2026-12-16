"use client";

import { useSearchParams } from "next/navigation";
import { PositionEditor } from "@/features/position-editor";

export function EditorPage() {
  const fen = useSearchParams().get("fen");
  // Даже некорректную позицию из ссылки загружаем как есть — её можно поправить в редакторе.
  const initial = fen && fen.split(" ")[0]?.split("/").length === 8 ? fen : undefined;
  const key = initial ?? "start";
  return <PositionEditor key={key} initialFen={initial} />;
}
