import type { LessonStep, StepAnswer } from "@/entities/lesson/types";
import type { StartedPuzzle } from "@/entities/puzzle/api";
import { apiFetch } from "@/shared/api/client";

// ───────── аналитика ─────────

export interface Achievement {
  code: string;
  title: string;
  description: string;
  icon: string;
  unlockedAt: string | null;
}

export type Phase = "opening" | "middlegame" | "endgame";

export interface Recommendation {
  kind: "review" | "theme" | "lesson" | "phase" | "play" | "streak" | "daily";
  title: string;
  text: string;
  href: string;
  theme?: string;
}

export interface Overview {
  today: string;
  xp: number;
  level: { level: number; current: number; next: number };
  streak: { current: number; best: number; activeToday: boolean };
  activity: {
    day: string;
    total: number;
    puzzles: number;
    lessons: number;
    games: number;
    reviews: number;
    xp: number;
  }[];
  activityFrom: string;
  puzzles: { rating: number; provisional: boolean; attempts: number; solved: number; history: number[] };
  skills: { key: string; title: string; attempts: number; solved: number; percent: number | null }[];
  weakThemes: { theme: string; attempts: number; solved: number; percent: number }[];
  games: { finished: number; wins: number; losses: number; draws: number; reviewed: number };
  phases: { phase: Phase; moves: number; accuracy: number | null; mistakes: number; blunders: number }[];
  lessons: { completed: number; total: number; next: { slug: string; title: string } | null };
  reviews: ReviewSummary;
  achievements: Achievement[];
  recommendations: Recommendation[];
}

export const PHASE_NAMES: Record<Phase, string> = {
  opening: "Дебют",
  middlegame: "Миттельшпиль",
  endgame: "Эндшпиль",
};

// ───────── повтор ошибок ─────────

export interface ReviewSummary {
  due: number;
  active: number;
  mastered: number;
  dueWithinDay: number;
}

export interface ReviewItem {
  id: string;
  kind: "puzzle" | "lesson_step" | "game_move";
  dueAt: string;
  reps: number;
  lapses: number;
  createdAt: string;
  puzzle?: { puzzleId: string; rating: number | null; themes: string[] };
  lessonStep?: { lessonSlug: string; lessonTitle: string; step: LessonStep };
  gameMove?: {
    gameId: string;
    ply: number;
    fen: string;
    played: string;
    playedSan: string;
    cls: "mistake" | "blunder";
  };
}

export interface ReviewAnswerResult {
  correct: boolean;
  status: "active" | "mastered";
  dueAt: string;
  intervalDays: number;
  best?: string;
  bestSan?: string;
  explanation?: string | null;
}

// ───────── избранное ─────────

export type FavoriteKind = "puzzle" | "game" | "position" | "lesson";

export interface Favorite {
  id: string;
  kind: FavoriteKind;
  refId: string;
  createdAt: string;
  collectionIds: string[];
  data: Record<string, unknown>;
}

export interface CollectionInfo {
  id: string;
  name: string;
  count: number;
  createdAt: string;
}

// ───────── история ─────────

export interface PuzzleHistoryItem {
  attemptId: string;
  puzzleId: string;
  status: "solved" | "failed";
  mode: "rated" | "theme" | "daily" | "review" | "placement";
  hintUsed: boolean;
  ratingDelta: number | null;
  puzzleRating: number;
  themes: string[];
  fen: string;
  finishedAt: string | null;
}

export interface LessonHistoryItem {
  slug: string;
  title: string;
  courseTitle: string;
  level: number;
  status: "in_progress" | "completed";
  bestScore: number;
  completedAt: string | null;
  updatedAt: string;
}

// ───────── онбординг ─────────

export interface PlacementResult {
  estimate: number;
  level: number;
  levelTitle: string;
  solved: number;
  total: number;
}

export interface OnboardingState {
  onboarded: boolean;
  placementLevel: number | null;
  test: { status: "active" | "finished"; step: number; total: number; result: PlacementResult | null } | null;
}

export type PlacementNext =
  { done: false; step: number; total: number; started: StartedPuzzle } | { done: true; result: PlacementResult };

const qs = (params: Record<string, string | number | undefined>) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : "";
};

export const progressApi = {
  overview: () => apiFetch<Overview>("/progress/overview"),
  unseenAchievements: () => apiFetch<Achievement[]>("/progress/achievements/unseen"),
  markSeen: (codes?: string[]) => apiFetch<void>("/progress/achievements/seen", { method: "POST", body: { codes } }),
};

export const reviewsApi = {
  queue: (limit = 20) => apiFetch<ReviewSummary & { items: ReviewItem[] }>(`/reviews/queue?limit=${limit}`),
  summary: () => apiFetch<ReviewSummary>("/reviews/summary"),
  answer: (id: string, body: { uci?: string; engineOk?: boolean; answer?: StepAnswer }) =>
    apiFetch<ReviewAnswerResult>(`/reviews/${id}/answer`, { method: "POST", body }),
  remove: (id: string) => apiFetch<void>(`/reviews/${id}`, { method: "DELETE" }),
  startPuzzle: (puzzleId: string) => apiFetch<StartedPuzzle>(`/puzzles/review/${puzzleId}/start`, { method: "POST" }),
};

export const favoritesApi = {
  list: (p: { kind?: FavoriteKind; collectionId?: string; limit?: number; offset?: number } = {}) =>
    apiFetch<{ items: Favorite[]; total: number }>(`/favorites${qs(p)}`),
  check: (kind: FavoriteKind, ids: string[]) =>
    ids.length
      ? apiFetch<string[]>(`/favorites/check${qs({ kind, ids: ids.join(",") })}`)
      : Promise.resolve([] as string[]),
  add: (kind: FavoriteKind, refId: string) =>
    apiFetch<Favorite>("/favorites", { method: "POST", body: { kind, refId } }),
  remove: (kind: FavoriteKind, refId: string) =>
    apiFetch<void>(`/favorites/${kind}/${encodeURIComponent(refId)}`, { method: "DELETE" }),
  collections: () => apiFetch<CollectionInfo[]>("/collections"),
  createCollection: (name: string) => apiFetch<CollectionInfo>("/collections", { method: "POST", body: { name } }),
  renameCollection: (id: string, name: string) =>
    apiFetch<{ id: string; name: string }>(`/collections/${id}`, { method: "PATCH", body: { name } }),
  removeCollection: (id: string) => apiFetch<void>(`/collections/${id}`, { method: "DELETE" }),
  addToCollection: (id: string, favoriteId: string) =>
    apiFetch<void>(`/collections/${id}/items/${favoriteId}`, { method: "PUT" }),
  removeFromCollection: (id: string, favoriteId: string) =>
    apiFetch<void>(`/collections/${id}/items/${favoriteId}`, { method: "DELETE" }),
};

export const historyApi = {
  puzzles: (p: { status?: string; mode?: string; theme?: string; limit?: number; offset?: number } = {}) =>
    apiFetch<{ items: PuzzleHistoryItem[]; total: number }>(`/history/puzzles${qs(p)}`),
  lessons: () => apiFetch<LessonHistoryItem[]>("/history/lessons"),
};

export const onboardingApi = {
  state: () => apiFetch<OnboardingState>("/onboarding"),
  choose: (path: "beginner" | "knows_rules" | "skip") =>
    apiFetch<OnboardingState>("/onboarding/choose", { method: "POST", body: { path } }),
  start: () => apiFetch<PlacementNext>("/onboarding/placement/start", { method: "POST" }),
  next: () => apiFetch<PlacementNext>("/onboarding/placement/next", { method: "POST" }),
};

/** Событие «что-то изменилось в прогрессе» — по нему проверяются новые достижения. */
export const PROGRESS_EVENT = "chesspath:progress";
export function notifyProgress(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(PROGRESS_EVENT));
}
