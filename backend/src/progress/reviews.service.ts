import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Chess } from 'chess.js';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { ErrorCode } from '../common/error-codes';
import { isCorrect, LessonStep } from '../learn/steps';
import { ActivityService } from './activity.service';
import { ReviewAnswerDto } from './dto/progress.dto';
import { ReviewItem, ReviewKind } from './progress.entity';
import { schedule, START_EASE } from './srs';

/** Какие шаги уроков попадают в повтор (игра с движком — нет). */
const REVIEWABLE_STEPS = new Set([
  'findMove',
  'choice',
  'clickSquares',
  'placePiece',
]);
/** Не больше стольких ошибок из одной партии */
export const MAX_GAME_ITEMS = 5;
const REVIEW_XP = 2;
/** Допуск по времени: карточку можно открыть чуть раньше срока */
const DUE_SLACK_MS = 60_000;

interface GameMovePayload {
  gameId: string;
  ply: number;
  fen: string;
  played: string;
  playedSan: string;
  best: string;
  bestSan: string;
  cls: 'mistake' | 'blunder';
}

interface LessonStepPayload {
  lessonId: string;
  lessonSlug: string;
  lessonTitle: string;
  stepIndex: number;
  step: LessonStep;
}

interface PuzzlePayload {
  puzzleId: string;
}

export interface PublicReviewItem {
  id: string;
  kind: ReviewKind;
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
    cls: 'mistake' | 'blunder';
  };
}

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(ReviewItem)
    private readonly items: Repository<ReviewItem>,
    private readonly dataSource: DataSource,
    private readonly activity: ActivityService,
  ) {}

  // ───────── пополнение очереди (из других модулей) ─────────

  /** Проваленная задача. Повторный провал — как ошибка при повторении. */
  addPuzzle(m: EntityManager, userId: string, puzzleId: string) {
    const payload: PuzzlePayload = { puzzleId };
    return this.upsert(m, userId, 'puzzle', puzzleId, payload, true);
  }

  addLessonStep(
    m: EntityManager,
    userId: string,
    lesson: { id: string; slug: string; title: string },
    stepIndex: number,
    step: LessonStep,
  ) {
    if (!REVIEWABLE_STEPS.has(step.type)) return Promise.resolve();
    const payload: LessonStepPayload = {
      lessonId: lesson.id,
      lessonSlug: lesson.slug,
      lessonTitle: lesson.title,
      stepIndex,
      step,
    };
    return this.upsert(
      m,
      userId,
      'lesson_step',
      `${lesson.id}:${stepIndex}`,
      payload,
      true,
    );
  }

  /**
   * Ошибки и зевки пользователя из разобранной партии.
   * bestMoves[i] — лучший ход движка в позиции перед ходом i.
   */
  async addGameMoves(
    userId: string,
    game: {
      id: string;
      initialFen: string;
      moves: string[];
      userColor: 'w' | 'b';
    },
    classes: string[],
    bestMoves: (string | null)[],
  ): Promise<number> {
    const chess = new Chess(game.initialFen);
    const found: GameMovePayload[] = [];
    for (let i = 0; i < game.moves.length; i++) {
      const fen = chess.fen();
      const mover = chess.turn();
      const uci = game.moves[i];
      const played = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4],
      });
      const cls = classes[i];
      const best = bestMoves[i];
      if (
        mover !== game.userColor ||
        (cls !== 'mistake' && cls !== 'blunder') ||
        !best ||
        best === uci
      ) {
        continue;
      }
      const bestSan = sanOf(fen, best);
      if (!bestSan) continue; // движок прислал невозможный ход — пропускаем
      found.push({
        gameId: game.id,
        ply: i + 1,
        fen,
        played: uci,
        playedSan: played.san,
        best,
        bestSan,
        cls,
      });
    }
    // Сначала зевки, потом ошибки; в пределах — по ходу партии.
    found.sort((a, b) =>
      a.cls === b.cls ? a.ply - b.ply : a.cls === 'blunder' ? -1 : 1,
    );
    const take = found.slice(0, MAX_GAME_ITEMS);
    await this.dataSource.transaction(async (m) => {
      for (const p of take) {
        await this.upsert(
          m,
          userId,
          'game_move',
          `${game.id}:${p.ply}`,
          p,
          false,
        );
      }
    });
    return take.length;
  }

  /**
   * Итог повторения задачи (попытка в режиме review закончилась).
   * Возвращает true, если карточка была оценена.
   */
  async gradePuzzle(
    m: EntityManager,
    userId: string,
    puzzleId: string,
    solved: boolean,
  ): Promise<boolean> {
    const item = await m.getRepository(ReviewItem).findOne({
      where: { userId, kind: 'puzzle', ref: puzzleId, status: 'active' },
      lock: { mode: 'pessimistic_write' },
    });
    if (!item) return false;
    await this.apply(m, item, solved);
    return true;
  }

  /** Состояние карточки задачи: пора повторять, ещё рано или карточки нет. */
  async puzzleState(
    userId: string,
    puzzleId: string,
  ): Promise<'due' | 'not_due' | 'none'> {
    const item = await this.items.findOneBy({
      userId,
      kind: 'puzzle',
      ref: puzzleId,
      status: 'active',
    });
    if (!item) return 'none';
    return isDue(item, new Date()) ? 'due' : 'not_due';
  }

  // ───────── API ─────────

  async queue(userId: string, limit = 20) {
    const now = new Date();
    const rows = await this.items
      .createQueryBuilder('r')
      .where('r.user_id = :userId AND r.status = :st AND r.due_at <= :now', {
        userId,
        st: 'active',
        now: new Date(now.getTime() + DUE_SLACK_MS),
      })
      .orderBy('r.due_at', 'ASC')
      .addOrderBy('r.id', 'ASC')
      .limit(limit)
      .getMany();
    const summary = await this.summary(userId);
    return { ...summary, items: await this.toPublicMany(rows) };
  }

  async summary(userId: string) {
    const [r] = await this.dataSource.query<
      { due: string; active: string; mastered: string; tomorrow: string }[]
    >(
      `SELECT count(*) FILTER (WHERE status = 'active' AND due_at <= now() + interval '1 minute') AS due,
              count(*) FILTER (WHERE status = 'active') AS active,
              count(*) FILTER (WHERE status = 'mastered') AS mastered,
              count(*) FILTER (WHERE status = 'active' AND due_at > now() + interval '1 minute'
                                 AND due_at <= now() + interval '1 day') AS tomorrow
         FROM review_items WHERE user_id = $1`,
      [userId],
    );
    return {
      due: Number(r.due),
      active: Number(r.active),
      mastered: Number(r.mastered),
      dueWithinDay: Number(r.tomorrow),
    };
  }

  async answer(userId: string, id: string, dto: ReviewAnswerDto) {
    return this.dataSource.transaction(async (m) => {
      const item = await m.getRepository(ReviewItem).findOne({
        where: { id, userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!item) throw new NotFoundException(ErrorCode.ReviewNotFound);
      if (item.kind === 'puzzle') {
        // Задачи повторяются через обычный тренажёр (пошаговая проверка на сервере)
        throw new BadRequestException(ErrorCode.ReviewUsePuzzleFlow);
      }
      if (item.status !== 'active' || !isDue(item, new Date())) {
        throw new ConflictException(ErrorCode.ReviewNotDue);
      }

      let correct: boolean;
      let reveal: Record<string, unknown>;
      if (item.kind === 'game_move') {
        const p = item.payload as unknown as GameMovePayload;
        const uci = dto.uci ?? '';
        const chess = new Chess(p.fen);
        try {
          chess.move({
            from: uci.slice(0, 2),
            to: uci.slice(2, 4),
            promotion: uci[4],
          });
        } catch {
          throw new BadRequestException(ErrorCode.IllegalMove);
        }
        // Лучший ход движка, мат или ход, который движок на клиенте признал равноценным
        correct =
          uci === p.best || chess.isCheckmate() || dto.engineOk === true;
        reveal = { best: p.best, bestSan: p.bestSan };
      } else {
        const p = item.payload as unknown as LessonStepPayload;
        correct = isCorrect(p.step, dto.answer);
        reveal = {
          explanation:
            'explanation' in p.step ? (p.step.explanation ?? null) : null,
        };
      }
      const next = await this.apply(m, item, correct);
      await this.activity.record(
        userId,
        { reviews: 1, xp: correct ? REVIEW_XP : 0 },
        m,
      );
      return { correct, ...reveal, ...next };
    });
  }

  async remove(userId: string, id: string): Promise<void> {
    const res = await this.items.delete({ id, userId });
    if (!res.affected) throw new NotFoundException(ErrorCode.ReviewNotFound);
  }

  // ───────── внутреннее ─────────

  private async apply(m: EntityManager, item: ReviewItem, correct: boolean) {
    const now = new Date();
    const next = schedule(item, correct, now);
    item.intervalDays = next.intervalDays;
    item.ease = next.ease;
    item.reps = next.reps;
    item.lapses = next.lapses;
    item.dueAt = next.dueAt;
    item.status = next.mastered ? 'mastered' : 'active';
    item.lastReviewedAt = now;
    await m.getRepository(ReviewItem).save(item);
    return {
      status: item.status,
      dueAt: item.dueAt.toISOString(),
      intervalDays: item.intervalDays,
    };
  }

  /**
   * Добавляет карточку или (relapse) снова ставит её в очередь как забытую.
   * Для партий повторный разбор не наказывает — карточка просто остаётся.
   */
  private async upsert(
    m: EntityManager,
    userId: string,
    kind: ReviewKind,
    ref: string,
    payload: object,
    relapse: boolean,
  ): Promise<void> {
    await m.query(
      `INSERT INTO review_items (user_id, kind, ref, payload, status, due_at, interval_days, ease, reps, lapses)
       VALUES ($1, $2, $3, $4, 'active', now(), 0, $5, 0, 0)
       ON CONFLICT (user_id, kind, ref) DO ${
         relapse
           ? `UPDATE SET payload = EXCLUDED.payload,
                         status = 'active',
                         due_at = LEAST(review_items.due_at, now()),
                         interval_days = 0,
                         reps = 0,
                         ease = GREATEST(1.3, review_items.ease - 0.2),
                         lapses = review_items.lapses + 1`
           : 'NOTHING'
       }`,
      [userId, kind, ref, JSON.stringify(payload), START_EASE],
    );
  }

  private async toPublicMany(rows: ReviewItem[]): Promise<PublicReviewItem[]> {
    const puzzleIds = rows.filter((r) => r.kind === 'puzzle').map((r) => r.ref);
    const puzzles = new Map<string, { rating: number; themes: string[] }>();
    if (puzzleIds.length) {
      const found = await this.dataSource.query<
        { id: string; rating: number; themes: string[] }[]
      >('SELECT id, rating, themes FROM puzzles WHERE id = ANY($1)', [
        puzzleIds,
      ]);
      for (const p of found) puzzles.set(p.id, p);
    }
    return rows.map((r) => {
      const base: PublicReviewItem = {
        id: r.id,
        kind: r.kind,
        dueAt: r.dueAt.toISOString(),
        reps: r.reps,
        lapses: r.lapses,
        createdAt: r.createdAt.toISOString(),
      };
      if (r.kind === 'puzzle') {
        const p = puzzles.get(r.ref);
        base.puzzle = {
          puzzleId: r.ref,
          rating: p?.rating ?? null,
          themes: p?.themes ?? [],
        };
      } else if (r.kind === 'lesson_step') {
        const p = r.payload as unknown as LessonStepPayload;
        base.lessonStep = {
          lessonSlug: p.lessonSlug,
          lessonTitle: p.lessonTitle,
          step: p.step,
        };
      } else {
        const p = r.payload as unknown as GameMovePayload;
        base.gameMove = {
          gameId: p.gameId,
          ply: p.ply,
          fen: p.fen,
          played: p.played,
          playedSan: p.playedSan,
          cls: p.cls,
        };
      }
      return base;
    });
  }
}

function isDue(item: ReviewItem, now: Date): boolean {
  return item.dueAt.getTime() <= now.getTime() + DUE_SLACK_MS;
}

function sanOf(fen: string, uci: string): string | null {
  try {
    return new Chess(fen).move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4],
    }).san;
  } catch {
    return null;
  }
}
