import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ErrorCode } from '../common/error-codes';
import { LimitsService } from '../billing/limits.service';
import { ActivityService } from '../progress/activity.service';
import { ReviewsService } from '../progress/reviews.service';
import { UserRole } from '../users/user.entity';
import { Course, Lesson, LessonProgress, UserStats } from './learn.entity';
import { gradeAnswers, INTERACTIVE } from './steps';

export type LessonStatus = 'locked' | 'available' | 'in_progress' | 'completed';
export const PASS_SCORE = 70;

export const LEVEL_TITLES = [
  'Знакомство с шахматами',
  'Новичок',
  'Начинающий',
  'Любитель',
  'Средний уровень',
  'Продвинутый',
  'Эксперт',
];

interface OrderedLesson {
  lesson: Lesson;
  course: Course;
}

@Injectable()
export class LearnService {
  constructor(
    @InjectRepository(Course) private readonly courses: Repository<Course>,
    @InjectRepository(Lesson) private readonly lessons: Repository<Lesson>,
    @InjectRepository(LessonProgress)
    private readonly progress: Repository<LessonProgress>,
    private readonly dataSource: DataSource,
    private readonly activity: ActivityService,
    private readonly reviews: ReviewsService,
    private readonly limits: LimitsService,
  ) {}

  /** Карта обучения: уровни → курсы → уроки со статусами. */
  async map(userId: string, role: UserRole) {
    const ordered = await this.orderedLessons();
    const statuses = await this.statuses(userId, role, ordered);
    const xp = await this.xp(userId);
    const premium = await this.limits.isPremium(userId, role);
    const levels = new Map<
      number,
      Map<string, { course: Course; lessons: unknown[] }>
    >();
    for (const { lesson, course } of ordered) {
      const lvl =
        levels.get(course.level) ??
        new Map<string, { course: Course; lessons: unknown[] }>();
      levels.set(course.level, lvl);
      const entry = lvl.get(course.id) ?? { course, lessons: [] as unknown[] };
      lvl.set(course.id, entry);
      entry.lessons.push({
        id: lesson.id,
        slug: lesson.slug,
        title: lesson.title,
        summary: lesson.summary,
        xp: lesson.xp,
        steps: lesson.steps.length,
        status: statuses.get(lesson.id)!.status,
        bestScore: statuses.get(lesson.id)!.bestScore,
      });
    }
    return {
      xp,
      premium,
      levels: [...levels.entries()].map(([level, courses]) => ({
        level,
        title: LEVEL_TITLES[level] ?? `Уровень ${level}`,
        courses: [...courses.values()].map(({ course, lessons }) => ({
          id: course.id,
          slug: course.slug,
          title: course.title,
          description: course.description,
          premium: course.premium,
          lessons,
        })),
      })),
    };
  }

  async lesson(userId: string, role: UserRole, slug: string) {
    const ordered = await this.orderedLessons();
    const idx = ordered.findIndex((o) => o.lesson.slug === slug);
    if (idx < 0) throw new NotFoundException(ErrorCode.LessonNotFound);
    const statuses = await this.statuses(userId, role, ordered);
    const { lesson, course } = ordered[idx];
    const st = statuses.get(lesson.id)!;
    // Сначала подписка: закрытому курсу нужен Premium, а не прохождение предыдущих уроков
    await this.assertPremiumAccess(userId, role, course);
    if (st.status === 'locked')
      throw new ForbiddenException(ErrorCode.LessonLocked);
    const next = ordered[idx + 1];
    return {
      id: lesson.id,
      slug: lesson.slug,
      title: lesson.title,
      summary: lesson.summary,
      xp: lesson.xp,
      steps: lesson.steps,
      course: { slug: course.slug, title: course.title, level: course.level },
      progress: {
        status: st.status,
        stepIndex: st.stepIndex,
        bestScore: st.bestScore,
      },
      nextLesson: next
        ? { slug: next.lesson.slug, title: next.lesson.title }
        : null,
    };
  }

  async saveProgress(
    userId: string,
    role: UserRole,
    slug: string,
    stepIndex: number,
  ): Promise<void> {
    const lesson = await this.accessible(userId, role, slug);
    const idx = Math.min(stepIndex, lesson.steps.length - 1);
    await this.dataSource.query(
      `INSERT INTO lesson_progress (user_id, lesson_id, status, step_index)
       VALUES ($1, $2, 'in_progress', $3)
       ON CONFLICT (user_id, lesson_id) DO UPDATE SET step_index = EXCLUDED.step_index, updated_at = now()`,
      [userId, lesson.id, idx],
    );
  }

  /** Завершение: сервер сам проверяет ответы, XP — только за первое прохождение. */
  async complete(
    userId: string,
    role: UserRole,
    slug: string,
    answers: unknown[],
  ) {
    const lesson = await this.accessible(userId, role, slug);
    const graded = gradeAnswers(lesson.steps, answers);
    const score =
      graded.total === 0
        ? 100
        : Math.round((graded.correct / graded.total) * 100);
    const passed = score >= PASS_SCORE;

    return this.dataSource.transaction(async (m) => {
      const repo = m.getRepository(LessonProgress);
      const existing = await repo.findOne({
        where: { userId, lessonId: lesson.id },
        lock: { mode: 'pessimistic_write' },
      });
      const firstPass = passed && existing?.status !== 'completed';
      const row =
        existing ??
        repo.create({
          userId,
          lessonId: lesson.id,
          status: 'in_progress',
          stepIndex: 0,
          bestScore: 0,
          completedAt: null,
        });
      row.bestScore = Math.max(row.bestScore, score);
      row.stepIndex = 0;
      if (passed && row.status !== 'completed') {
        row.status = 'completed';
        row.completedAt = new Date();
      }
      await repo.save(row);

      const xpGained = firstPass ? lesson.xp : 0;
      // Ошибки интерактивных шагов — в повтор
      for (let i = 0; i < lesson.steps.length; i++) {
        if (graded.perStep[i] === false) {
          await this.reviews.addLessonStep(
            m,
            userId,
            lesson,
            i,
            lesson.steps[i],
          );
        }
      }
      const achievements = await this.activity.record(
        userId,
        { lessons: 1, xp: xpGained },
        m,
      );
      const [{ xp }] = await m.query<{ xp: number }[]>(
        'SELECT COALESCE((SELECT xp FROM user_stats WHERE user_id = $1), 0) AS xp',
        [userId],
      );
      return {
        passed,
        score,
        correct: graded.correct,
        total: graded.total,
        perStep: graded.perStep,
        xpGained,
        xp,
        achievements,
      };
    });
  }

  // ───────── внутреннее ─────────

  private async xp(userId: string): Promise<number> {
    const row = await this.dataSource
      .getRepository(UserStats)
      .findOneBy({ userId });
    return row?.xp ?? 0;
  }

  private async accessible(
    userId: string,
    role: UserRole,
    slug: string,
  ): Promise<Lesson> {
    const ordered = await this.orderedLessons();
    const found = ordered.find((o) => o.lesson.slug === slug);
    if (!found) throw new NotFoundException(ErrorCode.LessonNotFound);
    const st = (await this.statuses(userId, role, ordered)).get(
      found.lesson.id,
    )!;
    await this.assertPremiumAccess(userId, role, found.course);
    if (st.status === 'locked')
      throw new ForbiddenException(ErrorCode.LessonLocked);
    return found.lesson;
  }

  private async assertPremiumAccess(
    userId: string,
    role: UserRole,
    course: Course,
  ): Promise<void> {
    if (course.premium && !(await this.limits.isPremium(userId, role))) {
      throw new ForbiddenException(ErrorCode.PremiumRequired);
    }
  }

  /** Все опубликованные уроки опубликованных курсов в порядке прохождения. */
  private async orderedLessons(): Promise<OrderedLesson[]> {
    const courses = await this.courses.find({
      where: { published: true },
      relations: { lessons: true },
      order: { level: 'ASC', order: 'ASC', slug: 'ASC' },
    });
    return courses.flatMap((course) =>
      (course.lessons ?? [])
        .filter((l) => l.published && l.steps.length > 0)
        .sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug))
        .map((lesson) => ({ lesson, course })),
    );
  }

  /**
   * Открыт первый урок и каждый следующий после пройденного предыдущего.
   * Админ и контент-менеджер видят всё.
   */
  private async statuses(
    userId: string,
    role: UserRole,
    ordered: OrderedLesson[],
  ) {
    const rows = await this.progress.find({ where: { userId } });
    const byLesson = new Map(rows.map((r) => [r.lessonId, r]));
    const stats = await this.dataSource
      .getRepository(UserStats)
      .findOneBy({ userId });
    // Уровни ниже выбранного в онбординге открыты без замков
    const openBelow = stats?.placementLevel ?? 0;
    const staff = role === UserRole.Admin || role === UserRole.ContentManager;
    const out = new Map<
      string,
      { status: LessonStatus; stepIndex: number; bestScore: number }
    >();
    let prevCompleted = true;
    let prevLevel = -1;
    for (const { lesson, course } of ordered) {
      const p = byLesson.get(lesson.id);
      // Первый урок уровня, начиная с которого идёт программа, тоже открыт
      const levelStart =
        course.level !== prevLevel && course.level <= openBelow;
      prevLevel = course.level;
      let status: LessonStatus;
      if (p?.status === 'completed') status = 'completed';
      else if (
        !prevCompleted &&
        !staff &&
        course.level >= openBelow &&
        !levelStart
      )
        status = 'locked';
      else status = p ? 'in_progress' : 'available';
      out.set(lesson.id, {
        status,
        stepIndex: p?.stepIndex ?? 0,
        bestScore: p?.bestScore ?? 0,
      });
      prevCompleted = status === 'completed';
    }
    return out;
  }
}

export function countInteractive(steps: { type: string }[]): number {
  return steps.filter((s) => INTERACTIVE.has(s.type)).length;
}
