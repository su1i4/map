import type { LessonStep, StepType } from "@/entities/lesson/types";
import { START_FEN } from "@/shared/lib/chess/position";

/** Заготовка нового шага каждого типа — сразу валидная, чтобы урок можно было сохранить. */
export function newStep(type: StepType): LessonStep {
  switch (type) {
    case "theory":
      return { type, title: "", text: "Текст объяснения" };
    case "demo":
      return { type, fen: START_FEN, moves: ["e2e4"], comments: [""] };
    case "findMove":
      return { type, text: "Найдите лучший ход", fen: START_FEN, solution: ["e2e4"] };
    case "choice":
      return { type, question: "Вопрос", options: ["Вариант 1", "Вариант 2"], correct: 0 };
    case "clickSquares":
      return { type, text: "Отметьте поля", fen: START_FEN, squares: ["e4"] };
    case "placePiece":
      return { type, text: "Поставьте фигуру", fen: "8/8/8/8/8/8/8/8 w - - 0 1", piece: "wQ", squares: ["d4"] };
    case "playOut":
      return { type, text: "Доиграйте партию", fen: "8/8/8/4k3/8/8/8/1Q2K3 w - - 0 1", goal: "mate", maxMoves: 20, engineLevel: 10 };
  }
}

/** Краткое описание шага для списка */
export function stepSummary(step: LessonStep): string {
  const t = "text" in step ? step.text : step.type === "choice" ? step.question : "";
  const s = (t || ("title" in step && step.title) || "").replace(/\s+/g, " ");
  return s.length > 70 ? `${s.slice(0, 70)}…` : s;
}

/** «e2-e4, d1-h5» ↔ стрелки */
export function parseArrows(s: string): { from: string; to: string }[] {
  return s
    .split(/[,;\s]+/)
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean)
    .map((p) => p.match(/^([a-h][1-8])-?([a-h][1-8])$/))
    .filter((m): m is RegExpMatchArray => m !== null)
    .map((m) => ({ from: m[1], to: m[2] }));
}

export function formatArrows(a: { from: string; to: string }[] | undefined): string {
  return (a ?? []).map((x) => `${x.from}-${x.to}`).join(", ");
}
