import * as Joi from 'joi';

export interface EnvConfig {
  NODE_ENV: 'development' | 'production' | 'test';
  PORT: number;
  DATABASE_URL: string;
  JWT_ACCESS_SECRET: string;
  JWT_ACCESS_TTL_SECONDS: number;
  REFRESH_TTL_DAYS: number;
  COOKIE_SECURE: boolean;
  FRONTEND_URL: string;
  TRUST_PROXY: boolean;
  LOGIN_MAX_ATTEMPTS: number;
  LOGIN_LOCK_MINUTES: number;
  GLOBAL_RATE_LIMIT: number;
  AUTH_RATE_LIMIT: number;
  DAILY_PUZZLE_TZ: string;
  BILLING_ENABLED: boolean;
  PAYMENT_PROVIDER: 'mock';
  PAYMENT_WEBHOOK_SECRET: string;
  PRICE_MONTH: number;
  PRICE_YEAR: number;
  FREE_PUZZLES_PER_DAY: number;
  FREE_REVIEWS_PER_DAY: number;
  FREE_FAVORITES: number;
  FREE_COLLECTIONS: number;
}

export const envValidationSchema = Joi.object<EnvConfig>({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().port().default(4000),
  DATABASE_URL: Joi.string()
    .uri({ scheme: ['postgres', 'postgresql'] })
    .required(),
  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_ACCESS_TTL_SECONDS: Joi.number().integer().min(60).default(900),
  REFRESH_TTL_DAYS: Joi.number().integer().min(1).max(365).default(30),
  COOKIE_SECURE: Joi.boolean().default(false),
  FRONTEND_URL: Joi.string().uri().default('http://localhost:3000'),
  TRUST_PROXY: Joi.boolean().default(false),
  LOGIN_MAX_ATTEMPTS: Joi.number().integer().min(1).default(5),
  LOGIN_LOCK_MINUTES: Joi.number().integer().min(1).default(15),
  /** запросов в минуту с одного IP на весь API */
  GLOBAL_RATE_LIMIT: Joi.number().integer().min(1).default(120),
  /** запросов в минуту с одного IP на login/register/refresh */
  AUTH_RATE_LIMIT: Joi.number().integer().min(1).default(10),
  /** Часовой пояс, по которому меняется задача дня */
  DAILY_PUZZLE_TZ: Joi.string().default('Asia/Bishkek'),
  /** Платёжный провайдер. Пока только mock; реальный добавляется новой реализацией PaymentProvider */
  /**
   * Тарифы и оплата. Выключено (по умолчанию) — все возможности бесплатны без лимитов,
   * эндпоинты оплаты и промокодов недоступны. Код подписки остаётся и включается этим флагом.
   */
  BILLING_ENABLED: Joi.boolean().default(false),
  PAYMENT_PROVIDER: Joi.string().valid('mock').default('mock'),
  /** Секрет подписи уведомлений об оплате */
  PAYMENT_WEBHOOK_SECRET: Joi.string()
    .min(16)
    .default('dev-webhook-secret-change-me'),
  /** Цены Premium в сомах */
  PRICE_MONTH: Joi.number().integer().min(1).default(399),
  PRICE_YEAR: Joi.number().integer().min(1).default(2990),
  /** Лимиты бесплатного тарифа */
  FREE_PUZZLES_PER_DAY: Joi.number().integer().min(1).default(20),
  FREE_REVIEWS_PER_DAY: Joi.number().integer().min(1).default(3),
  FREE_FAVORITES: Joi.number().integer().min(1).default(100),
  FREE_COLLECTIONS: Joi.number().integer().min(0).default(3),
})
  .unknown(true)
  .prefs({ abortEarly: false });
