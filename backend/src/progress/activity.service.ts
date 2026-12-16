import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, EntityManager } from 'typeorm';
import { addDays, dayIn } from '../common/day';
import { earnedCodes, ProgressMetrics } from './achievements';

export interface ActivityDelta {
  puzzles?: number;
  lessons?: number;
  games?: number;
  reviews?: number;
  xp?: number;
}

/** Условие «партия выиграна пользователем» для таблицы games. */
export const WIN_SQL = `((user_color = 'w' AND result = '1-0') OR (user_color = 'b' AND result = '0-1'))`;
export const LOSS_SQL = `((user_color = 'w' AND result = '0-1') OR (user_color = 'b' AND result = '1-0'))`;

/** Порог «рейтинг уже не предварительный» — как в статистике задач. */
const PROVISIONAL_RD = 110;

/**
 * Единая точка учёта активности: XP, календарь, серия дней и достижения.
 * Вызывается внутри транзакции действия (решение задачи, урок, партия, повтор).
 */
@Injectable()
export class ActivityService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
  ) {}

  today(): string {
    return dayIn(this.tz());
  }

  tz(): string {
    return this.config.get<string>('DAILY_PUZZLE_TZ') ?? 'Asia/Bishkek';
  }

  /** Записывает активность. Возвращает коды только что открытых достижений. */
  async record(
    userId: string,
    delta: ActivityDelta,
    m?: EntityManager,
  ): Promise<string[]> {
    if (!m) {
      return this.dataSource.transaction((tm) =>
        this.record(userId, delta, tm),
      );
    }
    const day = this.today();
    const xp = Math.max(0, Math.round(delta.xp ?? 0));
    await m.query(
      `INSERT INTO user_activity_days (user_id, day, puzzles, lessons, games, reviews, xp)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (user_id, day) DO UPDATE SET
         puzzles = user_activity_days.puzzles + EXCLUDED.puzzles,
         lessons = user_activity_days.lessons + EXCLUDED.lessons,
         games = user_activity_days.games + EXCLUDED.games,
         reviews = user_activity_days.reviews + EXCLUDED.reviews,
         xp = user_activity_days.xp + EXCLUDED.xp`,
      [
        userId,
        day,
        delta.puzzles ?? 0,
        delta.lessons ?? 0,
        delta.games ?? 0,
        delta.reviews ?? 0,
        xp,
      ],
    );

    await m.query(
      `INSERT INTO user_stats (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
      [userId],
    );
    const [stats] = await m.query<
      {
        current_streak: number;
        best_streak: number;
        last_active_day: string | null;
      }[]
    >(
      `SELECT current_streak, best_streak, to_char(last_active_day, 'YYYY-MM-DD') AS last_active_day
         FROM user_stats WHERE user_id = $1 FOR UPDATE`,
      [userId],
    );
    let streak = stats.current_streak;
    if (stats.last_active_day !== day) {
      streak = stats.last_active_day === addDays(day, -1) ? streak + 1 : 1;
    }
    await m.query(
      `UPDATE user_stats
          SET xp = xp + $2, current_streak = $3, best_streak = GREATEST(best_streak, $3),
              last_active_day = $4
        WHERE user_id = $1`,
      [userId, xp, streak, day],
    );
    return this.unlock(userId, m);
  }

  /** Проверяет условия достижений и открывает новые. */
  async unlock(userId: string, m: EntityManager): Promise<string[]> {
    const codes = earnedCodes(await this.metrics(userId, m));
    if (!codes.length) return [];
    const rows = await m.query<{ code: string }[]>(
      `INSERT INTO user_achievements (user_id, code)
       SELECT $1, unnest($2::varchar[])
       ON CONFLICT DO NOTHING
       RETURNING code`,
      [userId, codes],
    );
    return rows.map((r) => r.code);
  }

  async metrics(userId: string, m?: EntityManager): Promise<ProgressMetrics> {
    const [r] = await (m ?? this.dataSource.manager).query<
      Record<string, string | number | null>[]
    >(
      `SELECT
         (SELECT count(*) FROM puzzle_attempts WHERE user_id = $1 AND status = 'solved') AS puzzles_solved,
         (SELECT count(*) FROM lesson_progress WHERE user_id = $1 AND status = 'completed') AS lessons_completed,
         (SELECT count(*) FROM lesson_progress WHERE user_id = $1 AND best_score = 100) AS perfect_lessons,
         (SELECT count(*) FROM courses c
           WHERE c.published
             AND EXISTS (SELECT 1 FROM lessons l WHERE l.course_id = c.id AND l.published AND jsonb_array_length(l.steps) > 0)
             AND NOT EXISTS (
               SELECT 1 FROM lessons l
                WHERE l.course_id = c.id AND l.published AND jsonb_array_length(l.steps) > 0
                  AND NOT EXISTS (SELECT 1 FROM lesson_progress p
                                   WHERE p.lesson_id = l.id AND p.user_id = $1 AND p.status = 'completed'))
         ) AS courses_completed,
         (SELECT count(*) FROM games WHERE user_id = $1 AND status = 'finished') AS games_finished,
         (SELECT count(*) FROM games WHERE user_id = $1 AND ${WIN_SQL}) AS games_won,
         (SELECT COALESCE(max(engine_level), 0) FROM games WHERE user_id = $1 AND ${WIN_SQL}) AS max_win_level,
         (SELECT COALESCE(best_streak, 0) FROM user_stats WHERE user_id = $1) AS best_streak,
         (SELECT CASE WHEN rd <= $2 THEN rating ELSE 0 END FROM user_puzzle_ratings WHERE user_id = $1) AS puzzle_rating,
         (SELECT COALESCE(sum(reviews), 0) FROM user_activity_days WHERE user_id = $1) AS reviews_done`,
      [userId, PROVISIONAL_RD],
    );
    const n = (k: string) => Number(r[k] ?? 0);
    return {
      puzzlesSolved: n('puzzles_solved'),
      lessonsCompleted: n('lessons_completed'),
      perfectLessons: n('perfect_lessons'),
      coursesCompleted: n('courses_completed'),
      gamesFinished: n('games_finished'),
      gamesWon: n('games_won'),
      maxWinLevel: n('max_win_level'),
      bestStreak: n('best_streak'),
      puzzleRating: Math.floor(n('puzzle_rating')),
      reviewsDone: n('reviews_done'),
    };
  }
}
