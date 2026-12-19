import { ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, EntityManager } from 'typeorm';
import { dayIn } from '../common/day';
import { ErrorCode } from '../common/error-codes';
import type { EnvConfig } from '../config/env.validation';
import { UserRole } from '../users/user.entity';
import { Limits, PREMIUM_LIMITS } from './plans';

export type UsageKind = 'puzzles' | 'reviews';

/** Тариф пользователя и лимиты бесплатной версии. */
@Injectable()
export class LimitsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly config: ConfigService<EnvConfig, true>,
  ) {}

  freeLimits(): Limits {
    return {
      puzzlesPerDay: this.config.get('FREE_PUZZLES_PER_DAY', { infer: true }),
      reviewsPerDay: this.config.get('FREE_REVIEWS_PER_DAY', { infer: true }),
      favorites: this.config.get('FREE_FAVORITES', { infer: true }),
      collections: this.config.get('FREE_COLLECTIONS', { infer: true }),
      premiumLessons: false,
    };
  }

  today(): string {
    return dayIn(this.config.get('DAILY_PUZZLE_TZ', { infer: true }));
  }

  async premiumUntil(userId: string, m?: EntityManager): Promise<Date | null> {
    const [row] = await (m ?? this.dataSource.manager).query<
      { premium_until: Date | null }[]
    >('SELECT premium_until FROM subscriptions WHERE user_id = $1', [userId]);
    const until = row?.premium_until ? new Date(row.premium_until) : null;
    return until && until > new Date() ? until : null;
  }

  /** Включены ли тарифы. Если нет — у всех полный доступ без лимитов. */
  enabled(): boolean {
    return this.config.get('BILLING_ENABLED', { infer: true });
  }

  async isPremium(userId: string, role?: UserRole): Promise<boolean> {
    if (!this.enabled()) return true;
    // Персонал работает без ограничений (наполнение и проверка контента)
    if (role === UserRole.Admin || role === UserRole.ContentManager)
      return true;
    return (await this.premiumUntil(userId)) !== null;
  }

  async limitsFor(userId: string, role?: UserRole): Promise<Limits> {
    return (await this.isPremium(userId, role))
      ? PREMIUM_LIMITS
      : this.freeLimits();
  }

  /** Сколько использовано сегодня. */
  async usage(userId: string): Promise<Record<UsageKind, number>> {
    const day = this.today();
    const rows = await this.dataSource.query<
      { kind: UsageKind; count: number }[]
    >(
      'SELECT kind, count FROM usage_counters WHERE user_id = $1 AND day = $2',
      [userId, day],
    );
    const out: Record<UsageKind, number> = { puzzles: 0, reviews: 0 };
    for (const r of rows) if (r.kind in out) out[r.kind] = r.count;
    return out;
  }

  /**
   * Списывает единицу дневного лимита. Атомарно: два параллельных запроса
   * не пройдут сверх лимита. Premium — без ограничений (но счётчик ведётся).
   */
  async consume(
    userId: string,
    kind: UsageKind,
    role?: UserRole,
  ): Promise<{ used: number; limit: number | null }> {
    const limits = await this.limitsFor(userId, role);
    const limit =
      kind === 'puzzles' ? limits.puzzlesPerDay : limits.reviewsPerDay;
    const day = this.today();
    const finite = Number.isFinite(limit);
    const rows = await this.dataSource.query<{ count: number }[]>(
      `INSERT INTO usage_counters (user_id, day, kind, count) VALUES ($1, $2, $3, 1)
       ON CONFLICT (user_id, day, kind) DO UPDATE SET count = usage_counters.count + 1
       ${finite ? 'WHERE usage_counters.count < $4' : ''}
       RETURNING count`,
      finite ? [userId, day, kind, limit] : [userId, day, kind],
    );
    if (!rows.length) {
      throw new ForbiddenException({
        statusCode: 403,
        message: ErrorCode.DailyLimitReached,
        kind,
        limit,
      });
    }
    return { used: rows[0].count, limit: finite ? limit : null };
  }

  /** Проверка количественного лимита (избранное, коллекции). */
  async assertBelow(
    userId: string,
    kind: 'favorites' | 'collections',
    current: number,
    role?: UserRole,
  ): Promise<void> {
    const limits = await this.limitsFor(userId, role);
    if (current >= limits[kind]) {
      const premium = limits === PREMIUM_LIMITS;
      throw new ForbiddenException({
        statusCode: 403,
        message: premium
          ? kind === 'favorites'
            ? ErrorCode.FavoritesLimit
            : ErrorCode.CollectionsLimit
          : ErrorCode.PremiumRequired,
        kind,
        limit: limits[kind],
      });
    }
  }
}
