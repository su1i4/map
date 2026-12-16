import { EntityManager } from 'typeorm';
import { PlacementTest } from '../progress/progress.entity';

/** Тест уровня: 8 задач, сложность подстраивается «лесенкой» с уменьшающимся шагом. */
export const PLACEMENT_TOTAL = 8;
export const PLACEMENT_START = 1200;
const STEPS = [400, 300, 250, 200, 150, 120, 100, 80];
const MIN_TARGET = 600;
const MAX_TARGET = 2600;
/** Рейтинг из теста ставим, только если рейтинговых задач решено мало */
const OVERRIDE_BELOW_NB = 10;
const PLACEMENT_RD = 200;

export function nextTarget(
  target: number,
  step: number,
  solved: boolean,
): number {
  const delta = STEPS[Math.min(step, STEPS.length - 1)];
  return Math.max(
    MIN_TARGET,
    Math.min(MAX_TARGET, target + (solved ? delta : -delta)),
  );
}

/** Уровень программы обучения по оценке силы (0 — знакомство … 6 — эксперт). */
export function levelForRating(r: number): number {
  if (r < 1000) return 1;
  if (r < 1300) return 2;
  if (r < 1600) return 3;
  if (r < 1900) return 4;
  if (r < 2200) return 5;
  return 6;
}

/**
 * Учитывает результат задачи теста. Вызывается из транзакции завершения попытки.
 * Попытки, которые уже не текущие (повторный запрос), игнорируются.
 */
export async function applyPlacementResult(
  m: EntityManager,
  userId: string,
  attemptId: string,
  puzzle: { id: string; rating: number },
  solved: boolean,
): Promise<void> {
  const repo = m.getRepository(PlacementTest);
  const test = await repo.findOne({
    where: { userId },
    lock: { mode: 'pessimistic_write' },
  });
  if (!test || test.status !== 'active' || test.attemptId !== attemptId) return;
  test.results = [
    ...test.results,
    { puzzleId: puzzle.id, rating: puzzle.rating, solved },
  ];
  test.target = nextTarget(test.target, test.step, solved);
  test.step += 1;
  test.attemptId = null;
  if (test.step >= PLACEMENT_TOTAL) {
    test.status = 'finished';
    test.finishedAt = new Date();
    test.estimate = test.target;
    const level = levelForRating(test.estimate);
    await m.query(
      `INSERT INTO user_puzzle_ratings (user_id, rating, rd, volatility, nb)
       VALUES ($1, $2, $3, 0.06, 0)
       ON CONFLICT (user_id) DO UPDATE SET rating = EXCLUDED.rating, rd = EXCLUDED.rd, updated_at = now()
       WHERE user_puzzle_ratings.nb < $4`,
      [userId, test.estimate, PLACEMENT_RD, OVERRIDE_BELOW_NB],
    );
    await m.query(
      `INSERT INTO user_stats (user_id, onboarded, placement_level) VALUES ($1, true, $2)
       ON CONFLICT (user_id) DO UPDATE SET onboarded = true, placement_level = EXCLUDED.placement_level`,
      [userId, level],
    );
  }
  await repo.save(test);
}
