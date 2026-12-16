import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { ErrorCode } from '../common/error-codes';
import { LEVEL_TITLES } from '../learn/learn.service';
import { PlacementTest } from '../progress/progress.entity';
import {
  levelForRating,
  PLACEMENT_START,
  PLACEMENT_TOTAL,
} from './placement.logic';
import { PuzzlesService, StartedPuzzle } from './puzzles.service';

export type OnboardingPath = 'beginner' | 'knows_rules' | 'skip';

@Injectable()
export class PlacementService {
  constructor(
    @InjectRepository(PlacementTest)
    private readonly tests: Repository<PlacementTest>,
    private readonly puzzles: PuzzlesService,
    private readonly dataSource: DataSource,
  ) {}

  async state(userId: string) {
    const [stats] = await this.dataSource.query<
      { onboarded: boolean; placement_level: number | null }[]
    >('SELECT onboarded, placement_level FROM user_stats WHERE user_id = $1', [
      userId,
    ]);
    const test = await this.tests.findOneBy({ userId });
    return {
      onboarded: stats?.onboarded ?? false,
      placementLevel: stats?.placement_level ?? null,
      test: test ? this.testDto(test) : null,
    };
  }

  /** Выбор пути без теста. */
  async choose(userId: string, path: OnboardingPath) {
    const level = path === 'beginner' ? 0 : path === 'knows_rules' ? 1 : null;
    await this.dataSource.query(
      `INSERT INTO user_stats (user_id, onboarded, placement_level) VALUES ($1, true, $2)
       ON CONFLICT (user_id) DO UPDATE SET onboarded = true,
         placement_level = CASE WHEN $3 THEN EXCLUDED.placement_level ELSE user_stats.placement_level END`,
      [userId, level, path !== 'skip'],
    );
    return this.state(userId);
  }

  /** Начать тест заново. */
  async start(userId: string) {
    const prev = await this.tests.findOneBy({ userId });
    if (prev?.attemptId)
      await this.puzzles.abandon(userId, prev.attemptId).catch(() => undefined);
    await this.dataSource.query(
      `INSERT INTO placement_tests (user_id, status, step, target, results, attempt_id, estimate, finished_at, created_at)
       VALUES ($1, 'active', 0, $2, '[]', NULL, NULL, NULL, now())
       ON CONFLICT (user_id) DO UPDATE SET status = 'active', step = 0, target = $2, results = '[]',
         attempt_id = NULL, estimate = NULL, finished_at = NULL, created_at = now()`,
      [userId, PLACEMENT_START],
    );
    return this.next(userId);
  }

  /** Следующая задача теста или итог. Брошенная задача засчитывается как нерешённая. */
  async next(
    userId: string,
  ): Promise<
    | { done: false; step: number; total: number; started: StartedPuzzle }
    | { done: true; result: ReturnType<PlacementService['resultDto']> }
  > {
    let test = await this.tests.findOneBy({ userId });
    if (!test) throw new ConflictException(ErrorCode.PlacementNotActive);
    if (test.status === 'active' && test.attemptId) {
      await this.puzzles.abandon(userId, test.attemptId).catch(() => undefined);
      test = await this.tests.findOneByOrFail({ userId });
      // Попытка могла завершиться раньше (решена/сдана), но тест о ней не узнал
      if (test.status === 'active' && test.attemptId) {
        test.attemptId = null;
        await this.tests.save(test);
      }
    }
    if (test.status === 'finished')
      return { done: true, result: this.resultDto(test) };

    const exclude = test.results.map((r) => r.puzzleId);
    const started = await this.puzzles.startPlacement(
      userId,
      test.target,
      exclude,
    );
    if (!started) throw new NotFoundException(ErrorCode.NoPuzzles);
    await this.tests.update({ userId }, { attemptId: started.attemptId });
    return {
      done: false,
      step: test.step + 1,
      total: PLACEMENT_TOTAL,
      started,
    };
  }

  private testDto(t: PlacementTest) {
    return {
      status: t.status,
      step: t.step,
      total: PLACEMENT_TOTAL,
      result: t.status === 'finished' ? this.resultDto(t) : null,
    };
  }

  private resultDto(t: PlacementTest) {
    const estimate = t.estimate ?? t.target;
    const level = levelForRating(estimate);
    return {
      estimate,
      level,
      levelTitle: LEVEL_TITLES[level] ?? `Уровень ${level}`,
      solved: t.results.filter((r) => r.solved).length,
      total: t.results.length,
    };
  }
}
