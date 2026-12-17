import { Injectable } from '@nestjs/common';
import { Chess } from 'chess.js';
import { DataSource } from 'typeorm';
import { addDays } from '../common/day';
import { ACHIEVEMENT_BY_CODE, ACHIEVEMENTS } from './achievements';
import { ActivityService, LOSS_SQL, WIN_SQL } from './activity.service';
import {
  phaseStats,
  ReviewedGame,
  skillMap,
  ThemeStat,
  xpLevel,
} from './analytics';
import { HistoryPuzzlesQueryDto } from './dto/progress.dto';
import { ReviewsService } from './reviews.service';

const HEATMAP_DAYS = 7 * 17;
const PHASE_GAMES = 30;
const WEAK_MIN_ATTEMPTS = 5;
const WEAK_MAX_PERCENT = 70;
const PROVISIONAL_RD = 110;

export interface Recommendation {
  kind: 'review' | 'theme' | 'lesson' | 'phase' | 'play' | 'streak' | 'daily';
  title: string;
  text: string;
  href: string;
  /** Тема задач (для перевода названия на фронте) */
  theme?: string;
  /** Значения для текста рекомендации на языке пользователя (фронт собирает текст по kind) */
  params: Record<string, string | number>;
}

@Injectable()
export class ProgressService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly activity: ActivityService,
    private readonly reviews: ReviewsService,
  ) {}

  async overview(userId: string) {
    const today = this.activity.today();
    const q = <T>(sql: string, params: unknown[] = [userId]) =>
      this.dataSource.query<T[]>(sql, params);

    const [stats] = await q<{
      xp: number;
      current_streak: number;
      best_streak: number;
      last_active_day: string | null;
    }>(
      `SELECT xp, current_streak, best_streak, to_char(last_active_day, 'YYYY-MM-DD') AS last_active_day
         FROM user_stats WHERE user_id = $1`,
    );
    const xp = stats?.xp ?? 0;
    const last = stats?.last_active_day ?? null;
    const alive = last === today || last === addDays(today, -1);

    const from = addDays(today, -(HEATMAP_DAYS - 1));
    const days = await q<{
      day: string;
      puzzles: number;
      lessons: number;
      games: number;
      reviews: number;
      xp: number;
    }>(
      `SELECT to_char(day, 'YYYY-MM-DD') AS day, puzzles, lessons, games, reviews, xp
         FROM user_activity_days WHERE user_id = $1 AND day >= $2 ORDER BY day`,
      [userId, from],
    );

    const [rating] = await q<{ rating: number; rd: number; nb: number }>(
      'SELECT rating, rd, nb FROM user_puzzle_ratings WHERE user_id = $1',
    );
    const [ptot] = await q<{ attempts: string; solved: string }>(
      `SELECT count(*) FILTER (WHERE status <> 'active') AS attempts,
              count(*) FILTER (WHERE status = 'solved') AS solved
         FROM puzzle_attempts WHERE user_id = $1`,
    );
    const ratingHistory = await q<{ rating: number }>(
      `SELECT rating_after AS rating FROM puzzle_attempts
        WHERE user_id = $1 AND rated AND rating_after IS NOT NULL
        ORDER BY finished_at DESC LIMIT 60`,
    );
    const byThemeRaw = await q<{
      theme: string;
      attempts: string;
      solved: string;
    }>(
      `SELECT t.theme, count(*) AS attempts, count(*) FILTER (WHERE a.status = 'solved') AS solved
         FROM puzzle_attempts a
         JOIN puzzles p ON p.id = a.puzzle_id
         CROSS JOIN LATERAL unnest(p.themes) AS t(theme)
        WHERE a.user_id = $1 AND a.status <> 'active'
        GROUP BY t.theme`,
    );
    const byTheme: ThemeStat[] = byThemeRaw.map((t) => ({
      theme: t.theme,
      attempts: Number(t.attempts),
      solved: Number(t.solved),
    }));
    const weakThemes = byTheme
      .filter((t) => t.attempts >= WEAK_MIN_ATTEMPTS)
      .map((t) => ({
        ...t,
        percent: Math.round((t.solved / t.attempts) * 100),
      }))
      .filter((t) => t.percent < WEAK_MAX_PERCENT)
      .sort((a, b) => a.percent - b.percent || b.attempts - a.attempts)
      .slice(0, 5);

    const [games] = await q<{
      finished: string;
      wins: string;
      losses: string;
      draws: string;
      reviewed: string;
      last7: string;
    }>(
      `SELECT count(*) FILTER (WHERE status = 'finished') AS finished,
              count(*) FILTER (WHERE ${WIN_SQL}) AS wins,
              count(*) FILTER (WHERE ${LOSS_SQL}) AS losses,
              count(*) FILTER (WHERE result = '1/2-1/2') AS draws,
              count(*) FILTER (WHERE review IS NOT NULL) AS reviewed,
              count(*) FILTER (WHERE created_at > now() - interval '7 days') AS last7
         FROM games WHERE user_id = $1`,
    );
    const reviewedGames = await q<{
      initial_fen: string;
      moves: string[];
      user_color: 'w' | 'b';
      review: { classes: string[]; evals: number[] };
    }>(
      `SELECT initial_fen, moves, user_color, review FROM games
        WHERE user_id = $1 AND review IS NOT NULL
        ORDER BY created_at DESC LIMIT ${PHASE_GAMES}`,
    );
    const phases = phaseStats(
      reviewedGames.map((g): ReviewedGame => ({
        initialFen: g.initial_fen,
        moves: g.moves,
        userColor: g.user_color,
        classes: g.review.classes,
        evals: g.review.evals,
      })),
    );

    const [lessons] = await q<{ completed: string; total: string }>(
      `SELECT (SELECT count(*) FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id
                 WHERE p.user_id = $1 AND p.status = 'completed' AND l.published) AS completed,
              (SELECT count(*) FROM lessons l JOIN courses c ON c.id = l.course_id
                 WHERE l.published AND c.published AND jsonb_array_length(l.steps) > 0) AS total`,
    );
    const [nextLesson] = await q<{ slug: string; title: string }>(
      `SELECT l.slug, l.title
         FROM lessons l JOIN courses c ON c.id = l.course_id
        WHERE l.published AND c.published AND jsonb_array_length(l.steps) > 0
          AND NOT EXISTS (SELECT 1 FROM lesson_progress p
                           WHERE p.lesson_id = l.id AND p.user_id = $1 AND p.status = 'completed')
        -- Сначала уроки с уровня, выбранного в онбординге; если там нет уроков — любые непройденные
        ORDER BY (c.level >= COALESCE((SELECT placement_level FROM user_stats WHERE user_id = $1), 0)) DESC,
                 c.level, c."order", c.slug, l."order", l.slug
        LIMIT 1`,
    );
    const reviewSummary = await this.reviews.summary(userId);
    const unlocked = await q<{ code: string; unlocked_at: Date }>(
      'SELECT code, unlocked_at FROM user_achievements WHERE user_id = $1',
    );
    const unlockedMap = new Map(
      unlocked.map((u) => [u.code, new Date(u.unlocked_at).toISOString()]),
    );

    const activeToday = last === today;
    const puzzleRating = rating ? Math.round(rating.rating) : 1500;
    const recommendations: Recommendation[] = [];
    if (reviewSummary.due > 0) {
      recommendations.push({
        kind: 'review',
        title: 'Работа над ошибками',
        text: `Пора повторить: ${reviewSummary.due}`,
        href: '/review',
        params: { count: reviewSummary.due },
      });
    }
    if (nextLesson) {
      recommendations.push({
        kind: 'lesson',
        title: 'Следующий урок',
        text: nextLesson.title,
        href: `/learn/${nextLesson.slug}`,
        params: { title: nextLesson.title },
      });
    }
    if (weakThemes[0]) {
      recommendations.push({
        kind: 'theme',
        title: 'Слабая тема',
        text: `Решено ${weakThemes[0].percent}% задач`,
        href: `/puzzles/train?mode=theme&themes=${weakThemes[0].theme}`,
        theme: weakThemes[0].theme,
        params: { theme: weakThemes[0].theme, percent: weakThemes[0].percent },
      });
    }
    const weakPhase = phases
      .filter((p) => p.moves >= 15 && p.accuracy !== null)
      .sort((a, b) => a.accuracy! - b.accuracy!)[0];
    if (weakPhase && weakPhase.accuracy! < 80) {
      const theme =
        weakPhase.phase === 'opening'
          ? 'opening'
          : weakPhase.phase === 'endgame'
            ? 'endgame'
            : 'middlegame';
      recommendations.push({
        kind: 'phase',
        title: 'Слабая стадия партии',
        text: `${PHASE_TITLES[weakPhase.phase]}: точность ${weakPhase.accuracy}%`,
        href: `/puzzles/train?mode=theme&themes=${theme}`,
        params: { phase: weakPhase.phase, accuracy: weakPhase.accuracy! },
      });
    }
    if (Number(games.last7) === 0) {
      recommendations.push({
        kind: 'play',
        title: 'Сыграйте партию',
        text: 'Партия с движком и разбор покажут ваши ошибки',
        href: '/play',
        params: {},
      });
    }
    if (!activeToday && alive && (stats?.current_streak ?? 0) > 0) {
      recommendations.push({
        kind: 'streak',
        title: 'Сохраните серию',
        text: `Серия ${stats.current_streak} дн. — решите хотя бы одну задачу сегодня`,
        href: '/puzzles/train?mode=daily',
        params: { days: stats!.current_streak },
      });
    }

    return {
      today,
      xp,
      level: xpLevel(xp),
      streak: {
        current: alive ? (stats?.current_streak ?? 0) : 0,
        best: stats?.best_streak ?? 0,
        activeToday,
      },
      activity: days.map((d) => ({
        day: d.day,
        total: d.puzzles + d.lessons + d.games + d.reviews,
        puzzles: d.puzzles,
        lessons: d.lessons,
        games: d.games,
        reviews: d.reviews,
        xp: d.xp,
      })),
      activityFrom: from,
      puzzles: {
        rating: puzzleRating,
        provisional: !rating || rating.rd > PROVISIONAL_RD,
        attempts: Number(ptot.attempts),
        solved: Number(ptot.solved),
        history: ratingHistory.reverse().map((r) => Math.round(r.rating)),
      },
      skills: skillMap(byTheme),
      weakThemes,
      games: {
        finished: Number(games.finished),
        wins: Number(games.wins),
        losses: Number(games.losses),
        draws: Number(games.draws),
        reviewed: Number(games.reviewed),
      },
      phases,
      lessons: {
        completed: Number(lessons.completed),
        total: Number(lessons.total),
        next: nextLesson ?? null,
      },
      reviews: reviewSummary,
      achievements: ACHIEVEMENTS.map((a) => ({
        code: a.code,
        title: a.title,
        description: a.description,
        icon: a.icon,
        unlockedAt: unlockedMap.get(a.code) ?? null,
      })),
      recommendations: recommendations.slice(0, 4),
    };
  }

  async unseenAchievements(userId: string) {
    const rows = await this.dataSource.query<
      { code: string; unlocked_at: Date }[]
    >(
      `SELECT code, unlocked_at FROM user_achievements
        WHERE user_id = $1 AND NOT seen ORDER BY unlocked_at, code`,
      [userId],
    );
    return rows
      .filter((r) => ACHIEVEMENT_BY_CODE.has(r.code))
      .map((r) => {
        const d = ACHIEVEMENT_BY_CODE.get(r.code)!;
        return {
          code: r.code,
          title: d.title,
          description: d.description,
          icon: d.icon,
          unlockedAt: new Date(r.unlocked_at).toISOString(),
        };
      });
  }

  async markSeen(userId: string, codes?: string[]): Promise<void> {
    if (codes?.length) {
      await this.dataSource.query(
        'UPDATE user_achievements SET seen = true WHERE user_id = $1 AND code = ANY($2)',
        [userId, codes],
      );
    } else {
      await this.dataSource.query(
        'UPDATE user_achievements SET seen = true WHERE user_id = $1',
        [userId],
      );
    }
  }

  // ───────── история ─────────

  async puzzleHistory(userId: string, q: HistoryPuzzlesQueryDto) {
    const where = [`a.user_id = $1`, `a.status <> 'active'`];
    const params: unknown[] = [userId];
    if (q.status) {
      params.push(q.status);
      where.push(`a.status = $${params.length}`);
    }
    if (q.mode) {
      params.push(q.mode);
      where.push(`a.mode = $${params.length}`);
    }
    if (q.theme) {
      params.push([q.theme]);
      where.push(`p.themes && $${params.length}::varchar[]`);
    }
    const sqlWhere = where.join(' AND ');
    const [{ total }] = await this.dataSource.query<{ total: string }[]>(
      `SELECT count(*) AS total FROM puzzle_attempts a JOIN puzzles p ON p.id = a.puzzle_id WHERE ${sqlWhere}`,
      params,
    );
    const limit = q.limit ?? 20;
    const offset = q.offset ?? 0;
    const rows = await this.dataSource.query<
      {
        id: string;
        puzzle_id: string;
        status: string;
        mode: string;
        rated: boolean;
        hint_used: boolean;
        rating_before: number | null;
        rating_after: number | null;
        finished_at: Date | null;
        fen: string;
        moves: string[];
        rating: number;
        themes: string[];
      }[]
    >(
      `SELECT a.id, a.puzzle_id, a.status, a.mode, a.rated, a.hint_used, a.rating_before, a.rating_after,
              a.finished_at, p.fen, p.moves, p.rating, p.themes
         FROM puzzle_attempts a JOIN puzzles p ON p.id = a.puzzle_id
        WHERE ${sqlWhere}
        ORDER BY a.finished_at DESC NULLS LAST, a.id
        LIMIT ${limit} OFFSET ${offset}`,
      params,
    );
    return {
      total: Number(total),
      items: rows.map((r) => ({
        attemptId: r.id,
        puzzleId: r.puzzle_id,
        status: r.status,
        mode: r.mode,
        hintUsed: r.hint_used,
        ratingDelta:
          r.rated && r.rating_after !== null && r.rating_before !== null
            ? Math.round(r.rating_after) - Math.round(r.rating_before)
            : null,
        puzzleRating: r.rating,
        themes: r.themes,
        /** Позиция, которую видит решающий (после подводящего хода) */
        fen: afterSetup(r.fen, r.moves[0]),
        finishedAt: r.finished_at
          ? new Date(r.finished_at).toISOString()
          : null,
      })),
    };
  }

  async lessonHistory(userId: string) {
    const rows = await this.dataSource.query<
      {
        slug: string;
        title: string;
        course_title: string;
        level: number;
        status: string;
        best_score: number;
        completed_at: Date | null;
        updated_at: Date;
      }[]
    >(
      `SELECT l.slug, l.title, c.title AS course_title, c.level, p.status, p.best_score, p.completed_at, p.updated_at
         FROM lesson_progress p
         JOIN lessons l ON l.id = p.lesson_id
         JOIN courses c ON c.id = l.course_id
        WHERE p.user_id = $1 AND l.published AND c.published
        ORDER BY p.updated_at DESC`,
      [userId],
    );
    return rows.map((r) => ({
      slug: r.slug,
      title: r.title,
      courseTitle: r.course_title,
      level: r.level,
      status: r.status,
      bestScore: r.best_score,
      completedAt: r.completed_at
        ? new Date(r.completed_at).toISOString()
        : null,
      updatedAt: new Date(r.updated_at).toISOString(),
    }));
  }
}

const PHASE_TITLES = {
  opening: 'Дебют',
  middlegame: 'Миттельшпиль',
  endgame: 'Эндшпиль',
};

function afterSetup(fen: string, setup: string | undefined): string {
  try {
    const c = new Chess(fen);
    if (setup)
      c.move({
        from: setup.slice(0, 2),
        to: setup.slice(2, 4),
        promotion: setup[4],
      });
    return c.fen();
  } catch {
    return fen;
  }
}
