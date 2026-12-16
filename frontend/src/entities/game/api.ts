import { apiFetch } from "@/shared/api/client";
import type { MoveClass } from "@/shared/lib/chess/eval";

export type GameResult = "*" | "1-0" | "0-1" | "1/2-1/2";
export type Termination =
  "checkmate" | "stalemate" | "threefold" | "insufficient_material" | "fifty_moves" | "resignation";

export interface SavedReview {
  depth: number;
  accuracyWhite: number;
  accuracyBlack: number;
  classes: MoveClass[];
  evals: number[];
  /** Лучший ход движка перед каждым ходом — для повтора ошибок */
  bestMoves?: (string | null)[];
}

export interface Game {
  id: string;
  engineLevel: number;
  userColor: "w" | "b";
  initialFen: string;
  moves: string[];
  pgn: string;
  result: GameResult;
  termination: Termination | null;
  status: "active" | "finished";
  review: SavedReview | null;
  createdAt: string;
  updatedAt: string;
  finishedAt: string | null;
}

export interface GameFilters {
  outcome?: "win" | "loss" | "draw";
  status?: "active" | "finished";
  level?: number;
  reviewed?: boolean;
}

export interface GameSummary {
  id: string;
  engineLevel: number;
  userColor: "w" | "b";
  result: GameResult;
  termination: Termination | null;
  status: "active" | "finished";
  moveCount: number;
  initialFen: string;
  accuracy: number | null;
  createdAt: string;
  finishedAt: string | null;
}

export const gamesApi = {
  create: (body: { engineLevel: number; userColor: "w" | "b"; initialFen?: string }) =>
    apiFetch<Game>("/games", { method: "POST", body }),
  get: (id: string) => apiFetch<Game>(`/games/${id}`),
  list: (limit = 10, offset = 0, filters: GameFilters = {}) => {
    const q = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    for (const [k, v] of Object.entries(filters)) if (v !== undefined && v !== "") q.set(k, String(v));
    return apiFetch<{ items: GameSummary[]; total: number }>(`/games?${q}`);
  },
  updateMoves: (id: string, moves: string[]) =>
    apiFetch<Game>(`/games/${id}/moves`, { method: "PUT", body: { moves } }),
  resign: (id: string) => apiFetch<Game>(`/games/${id}/resign`, { method: "POST" }),
  saveReview: (id: string, review: SavedReview) =>
    apiFetch<Game>(`/games/${id}/review`, { method: "PUT", body: review }),
  remove: (id: string) => apiFetch<void>(`/games/${id}`, { method: "DELETE" }),
};

/** «Победа / Поражение / Ничья» с точки зрения пользователя. */
export function outcomeForUser(result: GameResult, userColor: "w" | "b"): "win" | "loss" | "draw" | null {
  if (result === "*") return null;
  if (result === "1/2-1/2") return "draw";
  const whiteWon = result === "1-0";
  return whiteWon === (userColor === "w") ? "win" : "loss";
}

export const TERMINATION_TEXT: Record<Termination, string> = {
  checkmate: "мат",
  stalemate: "пат",
  threefold: "троекратное повторение",
  insufficient_material: "недостаточно материала",
  fifty_moves: "правило 50 ходов",
  resignation: "сдача",
};
