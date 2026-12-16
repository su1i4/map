import type { PlanPeriod } from './billing.entity';

export interface PlanInfo {
  period: PlanPeriod;
  days: number;
  price: number;
  currency: 'KGS';
}

export interface Limits {
  /** Новых задач (рейтинговые и по темам) в день. Задача дня, повтор и тест — без лимита */
  puzzlesPerDay: number;
  /** Разборов партий движком в день */
  reviewsPerDay: number;
  favorites: number;
  collections: number;
  /** Курсы с флагом premium доступны только по подписке */
  premiumLessons: boolean;
}

export const PREMIUM_LIMITS: Limits = {
  puzzlesPerDay: Number.POSITIVE_INFINITY,
  reviewsPerDay: Number.POSITIVE_INFINITY,
  favorites: 5000,
  collections: 50,
  premiumLessons: true,
};

export function applyPromo(price: number, percent: number): number {
  return Math.max(0, Math.round((price * (100 - percent)) / 100));
}

/** Срок продлевается от конца текущего Premium, если он ещё действует. */
export function extendUntil(
  current: Date | null,
  days: number,
  now: Date,
): Date {
  const from = current && current > now ? current : now;
  return new Date(from.getTime() + days * 86_400_000);
}
