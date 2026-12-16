import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Chess } from 'chess.js';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { ErrorCode } from '../common/error-codes';
import { LimitsService } from '../billing/limits.service';
import { ActivityService } from '../progress/activity.service';
import type { UserRole } from '../users/user.entity';
import { ReviewsService } from '../progress/reviews.service';
import { Difficulty, NextPuzzleDto } from './dto/puzzles.dto';
import { updateGlicko } from './glicko2';
import { applyPlacementResult } from './placement.logic';
import { PuzzleAttempt, UserPuzzleRating } from './puzzle-attempt.entity';
import { DailyPuzzle, Puzzle, PuzzleThemeCount } from './puzzle.entity';

const DIFFICULTY_OFFSET: Record<Difficulty, number> = {
  easiest: -600,
  easier: -300,
  normal: 0,
  harder: 300,
  hardest: 600,
};
const MIN_RD = 60;
const MIN_PUZZLE_RD = 50;
/** Опыт за решённую задачу по режимам */
const PUZZLE_XP: Record<PuzzleAttempt['mode'], number> = {
  rated: 5,
  theme: 5,
  daily: 10,
  review: 2,
  placement: 0,
};

export interface PublicPuzzle {
  id: string;
  /** Позиция до подводящего хода соперника */
  fen: string;
  /** Ход соперника, после которого начинается решение */
  setupMove: string;
  rating: number;
  themes: string[];
  /** Сколько ходов нужно сделать решающему */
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
  result: 'correct' | 'wrong';
  /** Ответ соперника (если решение продолжается) */
  reply: string | null;
  solved: boolean;
  /** Ходы решения, начиная с хода, на котором ошиблись (только при ошибке) */
  solution: string[] | null;
  rating: { before: number; after: number } | null;
  /** Следующий ожидаемый ply от игрока */
  nextPly: number;
}

@Injectable()
export class PuzzlesService {
  constructor(
    @InjectRepository(Puzzle) private readonly puzzles: Repository<Puzzle>,
    @InjectRepository(PuzzleAttempt)
    private readonly attempts: Repository<PuzzleAttempt>,
    @InjectRepository(PuzzleThemeCount)
    private readonly themeCounts: Repository<PuzzleThemeCount>,
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
    private readonly activity: ActivityService,
    private readonly reviews: ReviewsService,
    private readonly limits: LimitsService,
  ) {}

  async next(
    userId: string,
    dto: NextPuzzleDto,
    role?: UserRole,
  ): Promise<StartedPuzzle> {
    const rating = await this.getRating(userId);
    const themes = dto.mode === 'theme' ? (dto.themes ?? []) : [];
    if (dto.mode === 'theme' && themes.length === 0) {
      throw new BadRequestException(ErrorCode.ValidationFailed);
    }
    const target =
      Math.round(rating.rating) + DIFFICULTY_OFFSET[dto.difficulty ?? 'normal'];
    const puzzle = await this.pickPuzzle(userId, target, themes);
    if (!puzzle) throw new NotFoundException(ErrorCode.NoPuzzles);
    // Дневной лимит бесплатного тарифа (задача дня, повтор и тест уровня — вне лимита)
    await this.limits.consume(userId, 'puzzles', role);
    return this.startAttempt(userId, puzzle, dto.mode, rating.rating);
  }

  /** Задача дня: одна на всех, выбирается при первом запросе за день. */
  async daily(userId: string): Promise<{
    day: string;
    puzzle: PublicPuzzle;
    status: 'new' | 'active' | 'solved' | 'failed';
  }> {
    const { day, puzzle } = await this.dailyPuzzle();
    const last = await this.attempts.findOne({
      where: { userId, puzzleId: puzzle.id, mode: 'daily' },
      order: { createdAt: 'DESC' },
    });
    return {
      day,
      puzzle: toPublic(puzzle),
      status: last ? last.status : 'new',
    };
  }

  async startDaily(userId: string): Promise<StartedPuzzle> {
    const { puzzle } = await this.dailyPuzzle();
    const rating = await this.getRating(userId);
    return this.startAttempt(userId, puzzle, 'daily', rating.rating);
  }

  /** Повтор проваленной задачи из очереди ошибок (без рейтинга). */
  async startReview(userId: string, puzzleId: string): Promise<StartedPuzzle> {
    const state = await this.reviews.puzzleState(userId, puzzleId);
    if (state === 'none') throw new NotFoundException(ErrorCode.ReviewNotFound);
    if (state === 'not_due')
      throw new ConflictException(ErrorCode.ReviewNotDue);
    const puzzle = await this.puzzles.findOneBy({ id: puzzleId });
    if (!puzzle) throw new NotFoundException(ErrorCode.NoPuzzles);
    const rating = await this.getRating(userId);
    return this.startAttempt(userId, puzzle, 'review', rating.rating, false);
  }

  /** Задача для теста уровня: ближайшая к целевому рейтингу, ещё не встречавшаяся в тесте. */
  async startPlacement(
    userId: string,
    target: number,
    exclude: string[],
  ): Promise<StartedPuzzle | null> {
    const puzzle =
      (await this.puzzles
        .createQueryBuilder('p')
        .where('p.rating BETWEEN :lo AND :hi', {
          lo: target - 150,
          hi: target + 150,
        })
        .andWhere(exclude.length ? 'p.id NOT IN (:...exclude)' : 'TRUE', {
          exclude,
        })
        .andWhere(
          'NOT EXISTS (SELECT 1 FROM puzzle_attempts a WHERE a.user_id = :userId AND a.puzzle_id = p.id)',
          { userId },
        )
        .orderBy('p.popularity', 'DESC')
        .addOrderBy('p.id', 'ASC')
        .limit(1)
        .getOne()) ??
      (await this.puzzles
        .createQueryBuilder('p')
        .where(exclude.length ? 'p.id NOT IN (:...exclude)' : 'TRUE', {
          exclude,
        })
        .orderBy('abs(p.rating - :target)', 'ASC')
        .addOrderBy('p.id', 'ASC')
        .setParameter('target', target)
        .limit(1)
        .getOne());
    if (!puzzle) return null;
    const rating = await this.getRating(userId);
    return this.startAttempt(userId, puzzle, 'placement', rating.rating, false);
  }

  /** Брошенная попытка засчитывается как нерешённая. */
  async abandon(userId: string, attemptId: string): Promise<void> {
    await this.dataSource.transaction(async (m) => {
      const attempt = await this.lockAttempt(m, userId, attemptId);
      if (attempt.status !== 'active') return;
      const puzzle = await m
        .getRepository(Puzzle)
        .findOneByOrFail({ id: attempt.puzzleId });
      await this.finish(m, attempt, puzzle, false);
    });
  }

  async move(
    userId: string,
    attemptId: string,
    ply: number,
    uci: string,
  ): Promise<MoveResult> {
    return this.dataSource.transaction(async (m) => {
      const attempt = await this.lockAttempt(m, userId, attemptId);
      if (attempt.status !== 'active') {
        throw new ConflictException(ErrorCode.AttemptFinished);
      }
      if (ply !== attempt.progress) {
        throw new ConflictException({
          statusCode: 409,
          message: ErrorCode.AttemptOutOfSync,
          expectedPly: attempt.progress,
        });
      }
      const puzzle = await m
        .getRepository(Puzzle)
        .findOneByOrFail({ id: attempt.puzzleId });
      const chess = new Chess(puzzle.fen);
      for (const mv of puzzle.moves.slice(0, attempt.progress))
        playUci(chess, mv);

      try {
        playUci(chess, uci);
      } catch {
        throw new BadRequestException(ErrorCode.IllegalMove);
      }

      const expected = puzzle.moves[attempt.progress];
      // Как на Lichess: любой ход, который ставит мат, засчитывается.
      const correct = uci === expected || chess.isCheckmate();

      if (!correct) {
        const solution = puzzle.moves.slice(attempt.progress);
        const rating = await this.finish(m, attempt, puzzle, false);
        return {
          result: 'wrong',
          reply: null,
          solved: false,
          solution,
          rating,
          nextPly: attempt.progress,
        };
      }

      const lastSolverMove =
        chess.isCheckmate() || attempt.progress + 1 >= puzzle.moves.length;
      if (lastSolverMove) {
        attempt.progress = puzzle.moves.length;
        const rating = await this.finish(m, attempt, puzzle, true);
        return {
          result: 'correct',
          reply: null,
          solved: true,
          solution: null,
          rating,
          nextPly: attempt.progress,
        };
      }

      const reply = puzzle.moves[attempt.progress + 1];
      attempt.progress += 2;
      if (attempt.progress >= puzzle.moves.length) {
        // В корректной задаче решение заканчивается ходом решающего, но страхуемся.
        const rating = await this.finish(m, attempt, puzzle, true);
        return {
          result: 'correct',
          reply,
          solved: true,
          solution: null,
          rating,
          nextPly: attempt.progress,
        };
      }
      await m.getRepository(PuzzleAttempt).save(attempt);
      return {
        result: 'correct',
        reply,
        solved: false,
        solution: null,
        rating: null,
        nextPly: attempt.progress,
      };
    });
  }

  /** Подсказка: какой фигурой ходить. Попытка перестаёт быть рейтинговой. */
  async hint(
    userId: string,
    attemptId: string,
  ): Promise<{ square: string; rated: boolean }> {
    return this.dataSource.transaction(async (m) => {
      const attempt = await this.lockAttempt(m, userId, attemptId);
      if (attempt.status !== 'active')
        throw new ConflictException(ErrorCode.AttemptFinished);
      if (attempt.mode === 'placement')
        throw new BadRequestException(ErrorCode.HintNotAllowed);
      const puzzle = await m
        .getRepository(Puzzle)
        .findOneByOrFail({ id: attempt.puzzleId });
      attempt.hintUsed = true;
      attempt.rated = false;
      await m.getRepository(PuzzleAttempt).save(attempt);
      return {
        square: puzzle.moves[attempt.progress].slice(0, 2),
        rated: false,
      };
    });
  }

  /** Сдаться и посмотреть решение — засчитывается как неудача. */
  async giveUp(userId: string, attemptId: string): Promise<MoveResult> {
    return this.dataSource.transaction(async (m) => {
      const attempt = await this.lockAttempt(m, userId, attemptId);
      if (attempt.status !== 'active')
        throw new ConflictException(ErrorCode.AttemptFinished);
      const puzzle = await m
        .getRepository(Puzzle)
        .findOneByOrFail({ id: attempt.puzzleId });
      const solution = puzzle.moves.slice(attempt.progress);
      const rating = await this.finish(m, attempt, puzzle, false);
      return {
        result: 'wrong',
        reply: null,
        solved: false,
        solution,
        rating,
        nextPly: attempt.progress,
      };
    });
  }

  async stats(userId: string) {
    const rating = await this.getRating(userId);
    const [totals] = await this.dataSource.query<
      { attempts: string; solved: string }[]
    >(
      `SELECT count(*) FILTER (WHERE status <> 'active') AS attempts,
              count(*) FILTER (WHERE status = 'solved') AS solved
         FROM puzzle_attempts WHERE user_id = $1`,
      [userId],
    );
    const byTheme = await this.dataSource.query<
      { theme: string; attempts: string; solved: string }[]
    >(
      `SELECT t.theme, count(*) AS attempts, count(*) FILTER (WHERE a.status = 'solved') AS solved
         FROM puzzle_attempts a
         JOIN puzzles p ON p.id = a.puzzle_id
         CROSS JOIN LATERAL unnest(p.themes) AS t(theme)
        WHERE a.user_id = $1 AND a.status <> 'active'
        GROUP BY t.theme
        ORDER BY count(*) DESC
        LIMIT 40`,
      [userId],
    );
    const recent = await this.attempts.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: 15,
      relations: { puzzle: true },
    });
    const history = await this.dataSource.query<{ rating: number; at: Date }[]>(
      `SELECT rating_after AS rating, finished_at AS at
         FROM puzzle_attempts
        WHERE user_id = $1 AND rated AND rating_after IS NOT NULL
        ORDER BY finished_at DESC LIMIT 100`,
      [userId],
    );
    return {
      rating: Math.round(rating.rating),
      rd: Math.round(rating.rd),
      provisional: rating.rd > 110,
      ratedCount: rating.nb,
      attempts: Number(totals.attempts),
      solved: Number(totals.solved),
      byTheme: byTheme.map((t) => ({
        theme: t.theme,
        attempts: Number(t.attempts),
        solved: Number(t.solved),
      })),
      recent: recent
        .filter((a) => a.status !== 'active')
        .map((a) => ({
          puzzleId: a.puzzleId,
          puzzleRating: a.puzzle?.rating ?? null,
          themes: a.puzzle?.themes ?? [],
          status: a.status,
          mode: a.mode,
          ratingDelta:
            a.rated && a.ratingAfter !== null && a.ratingBefore !== null
              ? Math.round(a.ratingAfter) - Math.round(a.ratingBefore)
              : null,
          finishedAt: a.finishedAt?.toISOString() ?? null,
        })),
      history: history.reverse().map((h) => Math.round(h.rating)),
    };
  }

  async themes(): Promise<{ theme: string; count: number }[]> {
    const rows = await this.themeCounts.find({ order: { count: 'DESC' } });
    return rows.map((r) => ({ theme: r.theme, count: r.count }));
  }

  // ───────────── внутреннее ─────────────

  private async getRating(
    userId: string,
    m?: EntityManager,
  ): Promise<UserPuzzleRating> {
    const repo = (m ?? this.dataSource.manager).getRepository(UserPuzzleRating);
    await repo
      .createQueryBuilder()
      .insert()
      .values({ userId, rating: 1500, rd: 350, volatility: 0.06, nb: 0 })
      .orIgnore()
      .execute();
    return repo.findOneByOrFail({ userId });
  }

  /**
   * Ищем нерешённую задачу рядом с целевым рейтингом.
   * Идём по индексу рейтинга от случайной точки вверх, потом вниз, потом расширяем окно.
   */
  private async pickPuzzle(
    userId: string,
    target: number,
    themes: string[],
  ): Promise<Puzzle | null> {
    const start = target + Math.round((Math.random() - 0.5) * 200);
    let found: Puzzle | null;
    if (themes.length && (await this.isRare(themes))) {
      // Редкая тема: по индексу рейтинга совпадения попадаются слишком редко.
      // Берём задачи темы через GIN-индекс и выбираем ближайшую по рейтингу.
      found = await this.puzzles
        .createQueryBuilder('p')
        .where('p.themes && :themes', { themes })
        .andWhere(
          'NOT EXISTS (SELECT 1 FROM puzzle_attempts a WHERE a.user_id = :userId AND a.puzzle_id = p.id)',
          { userId },
        )
        .orderBy('abs(p.rating - :start)', 'ASC')
        .addOrderBy('p.id', 'ASC')
        .setParameter('start', start)
        .limit(1)
        .getOne();
    } else {
      found = await this.findNear(userId, themes, start, target);
    }
    if (found) return found;
    // Все задачи уже встречались — даём повторить (без рейтинга).
    const qb = this.puzzles.createQueryBuilder('p');
    if (themes.length) qb.where('p.themes && :themes', { themes });
    return qb.orderBy('random()').limit(1).getOne();
  }

  /** Тема считается редкой, если задач с ней меньше 50 тысяч. */
  private async isRare(themes: string[]): Promise<boolean> {
    const [row] = await this.dataSource.query<{ total: string | null }[]>(
      'SELECT sum(count) AS total FROM puzzle_theme_counts WHERE theme = ANY($1)',
      [themes],
    );
    return Number(row?.total ?? 0) < 50_000;
  }

  /** Идём по индексу рейтинга от случайной точки вверх, потом вниз, потом расширяем окно. */
  private async findNear(
    userId: string,
    themes: string[],
    start: number,
    target: number,
  ): Promise<Puzzle | null> {
    const attempts: [boolean, number, number][] = [
      [true, start, target + 250],
      [false, start, target - 250],
      [true, start, 4000],
      [false, start, 0],
    ];
    for (const [up, from, limit] of attempts) {
      const found = await this.findUnseen(userId, themes, up, from, limit);
      if (found) return found;
    }
    return null;
  }

  private findUnseen(
    userId: string,
    themes: string[],
    up: boolean,
    from: number,
    limit: number,
  ): Promise<Puzzle | null> {
    const qb = this.puzzles
      .createQueryBuilder('p')
      .where(
        up
          ? 'p.rating >= :from AND p.rating <= :limit'
          : 'p.rating < :from AND p.rating >= :limit',
        {
          from,
          limit,
        },
      )
      .andWhere(
        'NOT EXISTS (SELECT 1 FROM puzzle_attempts a WHERE a.user_id = :userId AND a.puzzle_id = p.id)',
        { userId },
      );
    if (themes.length) qb.andWhere('p.themes && :themes', { themes });
    return qb
      .orderBy('p.rating', up ? 'ASC' : 'DESC')
      .addOrderBy('p.id', 'ASC')
      .limit(1)
      .getOne();
  }

  private async startAttempt(
    userId: string,
    puzzle: Puzzle,
    mode: PuzzleAttempt['mode'],
    userRating: number,
    canRate = true,
  ): Promise<StartedPuzzle> {
    const seen =
      !canRate ||
      (await this.attempts.exists({
        where: { userId, puzzleId: puzzle.id },
      }));
    const attempt = await this.attempts.save(
      this.attempts.create({
        userId,
        puzzleId: puzzle.id,
        mode,
        status: 'active',
        progress: 1,
        rated: !seen,
        hintUsed: false,
        ratingBefore: null,
        ratingAfter: null,
        finishedAt: null,
      }),
    );
    return {
      attemptId: attempt.id,
      rated: attempt.rated,
      puzzle: toPublic(puzzle),
      userRating: Math.round(userRating),
    };
  }

  private async lockAttempt(
    m: EntityManager,
    userId: string,
    attemptId: string,
  ): Promise<PuzzleAttempt> {
    const attempt = await m.getRepository(PuzzleAttempt).findOne({
      where: { id: attemptId, userId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!attempt) throw new NotFoundException(ErrorCode.AttemptNotFound);
    return attempt;
  }

  private async finish(
    m: EntityManager,
    attempt: PuzzleAttempt,
    puzzle: Puzzle,
    solved: boolean,
  ): Promise<{ before: number; after: number } | null> {
    attempt.status = solved ? 'solved' : 'failed';
    attempt.finishedAt = new Date();
    let change: { before: number; after: number } | null = null;

    if (attempt.rated) {
      await this.getRating(attempt.userId, m);
      const repo = m.getRepository(UserPuzzleRating);
      const row = await repo.findOne({
        where: { userId: attempt.userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (row) {
        const next = updateGlicko(row, [
          {
            rating: puzzle.rating,
            rd: Math.max(puzzle.ratingDeviation, MIN_PUZZLE_RD),
            score: solved ? 1 : 0,
          },
        ]);
        attempt.ratingBefore = row.rating;
        row.rating = Math.min(3400, Math.max(400, next.rating));
        row.rd = Math.max(MIN_RD, next.rd);
        row.volatility = Math.min(0.1, next.volatility);
        row.nb += 1;
        attempt.ratingAfter = row.rating;
        await repo.save(row);
        change = {
          before: Math.round(attempt.ratingBefore),
          after: Math.round(row.rating),
        };
      }
    }
    await m.getRepository(PuzzleAttempt).save(attempt);

    const userId = attempt.userId;
    let reviewed = 0;
    if (attempt.mode === 'review') {
      if (await this.reviews.gradePuzzle(m, userId, puzzle.id, solved))
        reviewed = 1;
    } else if (!solved && attempt.mode !== 'placement') {
      await this.reviews.addPuzzle(m, userId, puzzle.id);
    }
    if (attempt.mode === 'placement') {
      await applyPlacementResult(m, userId, attempt.id, puzzle, solved);
    }
    await this.activity.record(
      userId,
      {
        puzzles: 1,
        reviews: reviewed,
        xp: solved ? PUZZLE_XP[attempt.mode] : 0,
      },
      m,
    );
    return change;
  }

  private async dailyPuzzle(): Promise<{ day: string; puzzle: Puzzle }> {
    const day = new Intl.DateTimeFormat('en-CA', {
      timeZone: this.config.get<string>('DAILY_PUZZLE_TZ') ?? 'Asia/Bishkek',
    }).format(new Date());
    const repo = this.dataSource.getRepository(DailyPuzzle);
    let row = await repo.findOneBy({ day });
    if (!row) {
      const pick =
        (
          await this.dataSource.query<{ id: string }[]>(
            `SELECT id FROM puzzles
            WHERE popularity >= 85 AND nb_plays >= 500 AND rating BETWEEN 1200 AND 1900
            ORDER BY md5(id || $1) LIMIT 1`,
            [day],
          )
        )[0] ??
        (
          await this.dataSource.query<{ id: string }[]>(
            `SELECT id FROM puzzles ORDER BY md5(id || $1) LIMIT 1`,
            [day],
          )
        )[0];
      if (!pick) throw new NotFoundException(ErrorCode.NoPuzzles);
      await repo
        .createQueryBuilder()
        .insert()
        .values({ day, puzzleId: pick.id })
        .orIgnore()
        .execute();
      row = await repo.findOneByOrFail({ day });
    }
    const puzzle = await this.puzzles.findOneBy({ id: row.puzzleId });
    if (!puzzle) throw new NotFoundException(ErrorCode.NoPuzzles);
    return { day, puzzle };
  }
}

export function playUci(chess: Chess, uci: string): void {
  chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
}

function toPublic(p: Puzzle): PublicPuzzle {
  return {
    id: p.id,
    fen: p.fen,
    setupMove: p.moves[0],
    rating: p.rating,
    themes: p.themes,
    solutionLength: Math.ceil((p.moves.length - 1) / 2),
    gameUrl: p.gameUrl,
  };
}
