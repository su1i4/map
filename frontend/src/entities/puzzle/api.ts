import { apiFetch } from "@/shared/api/client";

export type Difficulty = "easiest" | "easier" | "normal" | "harder" | "hardest";

export interface PublicPuzzle {
  id: string;
  fen: string;
  setupMove: string;
  rating: number;
  themes: string[];
  solutionLength: number;
  gameUrl: string | null;
}

export interface StartedPuzzle {
  attemptId: string;
  rated: boolean;
  puzzle: PublicPuzzle;
  userRating: number;
}

export interface MoveResult {
  result: "correct" | "wrong";
  reply: string | null;
  solved: boolean;
  solution: string[] | null;
  rating: { before: number; after: number } | null;
  nextPly: number;
}

export interface PuzzleStats {
  rating: number;
  rd: number;
  provisional: boolean;
  ratedCount: number;
  attempts: number;
  solved: number;
  byTheme: { theme: string; attempts: number; solved: number }[];
  recent: {
    puzzleId: string;
    puzzleRating: number | null;
    themes: string[];
    status: "solved" | "failed";
    mode: string;
    ratingDelta: number | null;
    finishedAt: string | null;
  }[];
  history: number[];
}

export const puzzlesApi = {
  next: (body: { mode: "rated" | "theme"; themes?: string[]; difficulty?: Difficulty }) =>
    apiFetch<StartedPuzzle>("/puzzles/next", { method: "POST", body }),
  daily: () =>
    apiFetch<{ day: string; puzzle: PublicPuzzle; status: "new" | "active" | "solved" | "failed" }>(
      "/puzzles/daily",
    ),
  startDaily: () => apiFetch<StartedPuzzle>("/puzzles/daily/start", { method: "POST" }),
  move: (attemptId: string, ply: number, uci: string) =>
    apiFetch<MoveResult>(`/puzzles/attempts/${attemptId}/move`, { method: "POST", body: { ply, uci } }),
  hint: (attemptId: string) =>
    apiFetch<{ square: string; rated: boolean }>(`/puzzles/attempts/${attemptId}/hint`, { method: "POST" }),
  giveUp: (attemptId: string) =>
    apiFetch<MoveResult>(`/puzzles/attempts/${attemptId}/give-up`, { method: "POST" }),
  stats: () => apiFetch<PuzzleStats>("/puzzles/me"),
  themes: () => apiFetch<{ theme: string; count: number }[]>("/puzzles/themes"),
};
