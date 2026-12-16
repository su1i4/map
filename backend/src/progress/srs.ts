/**
 * Интервальное повторение (упрощённый SM-2).
 * Верно: 1 день → 3 дня → интервал × лёгкость. Ошибка: снова через 10 минут, лёгкость падает.
 * Карточка считается выученной, когда следующий интервал больше MASTERED_DAYS.
 */
export interface SrsState {
  intervalDays: number;
  ease: number;
  reps: number;
  lapses: number;
}

export interface SrsNext extends SrsState {
  dueAt: Date;
  mastered: boolean;
}

export const MIN_EASE = 1.3;
export const MAX_EASE = 3.0;
export const START_EASE = 2.5;
export const MASTERED_DAYS = 45;
export const RETRY_MINUTES = 10;
const DAY_MS = 86_400_000;

export function schedule(
  state: SrsState,
  correct: boolean,
  now: Date,
): SrsNext {
  if (!correct) {
    return {
      intervalDays: 0,
      ease: round2(Math.max(MIN_EASE, state.ease - 0.2)),
      reps: 0,
      lapses: state.lapses + 1,
      dueAt: new Date(now.getTime() + RETRY_MINUTES * 60_000),
      mastered: false,
    };
  }
  const reps = state.reps + 1;
  const intervalDays =
    reps === 1
      ? 1
      : reps === 2
        ? 3
        : Math.round(state.intervalDays * state.ease);
  return {
    intervalDays,
    ease: round2(Math.min(MAX_EASE, state.ease + 0.05)),
    reps,
    lapses: state.lapses,
    dueAt: new Date(now.getTime() + intervalDays * DAY_MS),
    mastered: intervalDays > MASTERED_DAYS,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
