import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, EntityManager } from 'typeorm';
import { ErrorCode } from '../common/error-codes';
import type { EnvConfig } from '../config/env.validation';
import { UserRole } from '../users/user.entity';
import {
  Payment,
  PlanPeriod,
  PromoCode,
  PromoRedemption,
  Subscription,
} from './billing.entity';
import { LimitsService } from './limits.service';
import { applyPromo, extendUntil, PlanInfo } from './plans';
import {
  PAYMENT_PROVIDER,
  type PaymentProvider,
  type WebhookEvent,
} from './providers/payment-provider';

const PERIOD_DAYS: Record<PlanPeriod, number> = { month: 30, year: 365 };

@Injectable()
export class BillingService {
  private readonly log = new Logger(BillingService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly config: ConfigService<EnvConfig, true>,
    private readonly limits: LimitsService,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider,
  ) {}

  plans(): {
    plans: PlanInfo[];
    free: ReturnType<LimitsService['freeLimits']>;
  } {
    return {
      plans: (['month', 'year'] as PlanPeriod[]).map((period) =>
        this.plan(period),
      ),
      free: this.limits.freeLimits(),
    };
  }

  async me(userId: string, role: UserRole) {
    const until = await this.limits.premiumUntil(userId);
    const staff = role === UserRole.Admin || role === UserRole.ContentManager;
    const limits = await this.limits.limitsFor(userId, role);
    const usage = await this.limits.usage(userId);
    const fin = (n: number) => (Number.isFinite(n) ? n : null);
    return {
      plan: until || staff ? 'premium' : 'free',
      premiumUntil: until?.toISOString() ?? null,
      staff,
      limits: {
        puzzlesPerDay: fin(limits.puzzlesPerDay),
        reviewsPerDay: fin(limits.reviewsPerDay),
        favorites: limits.favorites,
        collections: limits.collections,
        premiumLessons: limits.premiumLessons,
      },
      usage,
    };
  }

  async payments(userId: string) {
    const rows = await this.dataSource.getRepository(Payment).find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: 50,
    });
    return rows.map((p) => ({
      id: p.id,
      period: p.period,
      amount: p.amount,
      currency: p.currency,
      status: p.status,
      createdAt: p.createdAt.toISOString(),
      paidAt: p.paidAt?.toISOString() ?? null,
    }));
  }

  /** Проверка промокода до оплаты: цена со скидкой или бесплатные дни. */
  async checkPromo(userId: string, code: string, period: PlanPeriod) {
    const promo = await this.findUsablePromo(
      this.dataSource.manager,
      userId,
      code,
    );
    const plan = this.plan(period);
    return promo.kind === 'percent'
      ? {
          kind: 'percent' as const,
          value: promo.value,
          price: plan.price,
          finalPrice: applyPromo(plan.price, promo.value),
        }
      : { kind: 'days' as const, value: promo.value };
  }

  /** Промокод на бесплатные дни — сразу продлевает Premium. */
  async redeemDays(userId: string, code: string) {
    return this.dataSource.transaction(async (m) => {
      const promo = await this.findUsablePromo(m, userId, code, true);
      if (promo.kind !== 'days')
        throw new BadRequestException(ErrorCode.PromoWrongKind);
      await this.markRedeemed(m, promo, userId);
      const until = await this.grant(m, userId, promo.value);
      return { premiumUntil: until.toISOString() };
    });
  }

  /**
   * Начать оплату. Скидка 100% — Premium выдаётся сразу без провайдера.
   * Промокод списывается только при успешной оплате.
   */
  async checkout(userId: string, period: PlanPeriod, promoCode?: string) {
    const plan = this.plan(period);
    let amount = plan.price;
    let promoId: string | null = null;
    if (promoCode) {
      const promo = await this.findUsablePromo(
        this.dataSource.manager,
        userId,
        promoCode,
      );
      if (promo.kind !== 'percent')
        throw new BadRequestException(ErrorCode.PromoWrongKind);
      amount = applyPromo(plan.price, promo.value);
      promoId = promo.id;
    }
    const repo = this.dataSource.getRepository(Payment);
    const payment = await repo.save(
      repo.create({
        userId,
        provider: this.provider.name,
        providerPaymentId: null,
        period,
        amount,
        currency: plan.currency,
        status: 'pending',
        promoCodeId: promoId,
        paidAt: null,
      }),
    );
    if (amount === 0) {
      const res = await this.settle(payment.id, 'succeeded');
      return {
        paymentId: payment.id,
        checkoutUrl: null,
        status: 'succeeded' as const,
        premiumUntil: res.premiumUntil,
      };
    }
    const frontend = this.config.get('FRONTEND_URL', { infer: true });
    const result = await this.provider.createCheckout({
      paymentId: payment.id,
      amount,
      currency: plan.currency,
      description: `ChessPath Premium — ${period === 'month' ? '1 месяц' : '1 год'}`,
      returnUrl: `${frontend}/billing?payment=${payment.id}`,
    });
    await repo.update(
      { id: payment.id },
      { providerPaymentId: result.providerPaymentId },
    );
    return {
      paymentId: payment.id,
      checkoutUrl: result.checkoutUrl,
      status: 'pending' as const,
      premiumUntil: null,
    };
  }

  async payment(userId: string, id: string) {
    const p = await this.dataSource
      .getRepository(Payment)
      .findOneBy({ id, userId });
    if (!p) throw new NotFoundException(ErrorCode.PaymentNotFound);
    return {
      id: p.id,
      period: p.period,
      amount: p.amount,
      currency: p.currency,
      status: p.status,
      createdAt: p.createdAt.toISOString(),
      paidAt: p.paidAt?.toISOString() ?? null,
    };
  }

  /** Уведомление провайдера. Повторное уведомление об уже оплаченном платеже ничего не меняет. */
  async webhook(
    headers: Record<string, string | string[] | undefined>,
    rawBody: Buffer | undefined,
  ) {
    const event = rawBody ? this.provider.parseWebhook(headers, rawBody) : null;
    if (!event) throw new BadRequestException(ErrorCode.BadSignature);
    const p = await this.dataSource.getRepository(Payment).findOneBy({
      provider: this.provider.name,
      providerPaymentId: event.providerPaymentId,
    });
    if (!p) throw new NotFoundException(ErrorCode.PaymentNotFound);
    return this.settle(p.id, event.status);
  }

  /** Только для тестового провайдера: «оплатить» на странице-заглушке. */
  async mockComplete(
    userId: string,
    id: string,
    status: WebhookEvent['status'],
  ) {
    const p = await this.dataSource
      .getRepository(Payment)
      .findOneBy({ id, userId });
    if (!p || p.provider !== 'mock')
      throw new NotFoundException(ErrorCode.PaymentNotFound);
    if (p.status !== 'pending')
      throw new ConflictException(ErrorCode.PaymentFinished);
    return this.settle(p.id, status);
  }

  // ───────── внутреннее ─────────

  private plan(period: PlanPeriod): PlanInfo {
    return {
      period,
      days: PERIOD_DAYS[period],
      price: this.config.get(
        period === 'month' ? 'PRICE_MONTH' : 'PRICE_YEAR',
        { infer: true },
      ),
      currency: 'KGS',
    };
  }

  /** Перевод платежа в итоговый статус: один раз, под блокировкой строки. */
  private async settle(paymentId: string, status: WebhookEvent['status']) {
    return this.dataSource.transaction(async (m) => {
      const p = await m.getRepository(Payment).findOne({
        where: { id: paymentId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!p) throw new NotFoundException(ErrorCode.PaymentNotFound);
      if (p.status !== 'pending') {
        const until = await this.limits.premiumUntil(p.userId, m);
        return { status: p.status, premiumUntil: until?.toISOString() ?? null };
      }
      p.status = status;
      let until: Date | null = null;
      if (status === 'succeeded') {
        p.paidAt = new Date();
        if (p.promoCodeId) {
          const promo = await m.getRepository(PromoCode).findOne({
            where: { id: p.promoCodeId },
            lock: { mode: 'pessimistic_write' },
          });
          // Оплата прошла — промокод засчитываем, даже если лимит успел кончиться (деньги уже списаны)
          if (promo) await this.markRedeemed(m, promo, p.userId, false);
        }
        until = await this.grant(m, p.userId, PERIOD_DAYS[p.period]);
        this.log.log(`Оплата ${p.id}: Premium до ${until.toISOString()}`);
      }
      await m.getRepository(Payment).save(p);
      return { status: p.status, premiumUntil: until?.toISOString() ?? null };
    });
  }

  private async grant(
    m: EntityManager,
    userId: string,
    days: number,
  ): Promise<Date> {
    await m.query(
      'INSERT INTO subscriptions (user_id) VALUES ($1) ON CONFLICT DO NOTHING',
      [userId],
    );
    const sub = await m.getRepository(Subscription).findOneOrFail({
      where: { userId },
      lock: { mode: 'pessimistic_write' },
    });
    sub.premiumUntil = extendUntil(sub.premiumUntil, days, new Date());
    await m.getRepository(Subscription).save(sub);
    return sub.premiumUntil;
  }

  private async findUsablePromo(
    m: EntityManager,
    userId: string,
    raw: string,
    lock = false,
  ): Promise<PromoCode> {
    const code = raw.trim().toUpperCase();
    const promo = await m.getRepository(PromoCode).findOne({
      where: { code },
      ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}),
    });
    if (!promo || !promo.active)
      throw new BadRequestException(ErrorCode.PromoInvalid);
    if (promo.expiresAt && promo.expiresAt <= new Date())
      throw new BadRequestException(ErrorCode.PromoExpired);
    const used = await m
      .getRepository(PromoRedemption)
      .existsBy({ promoCodeId: promo.id, userId });
    if (used) throw new BadRequestException(ErrorCode.PromoAlreadyUsed);

    if (promo.maxUses !== null && promo.used >= promo.maxUses)
      throw new BadRequestException(ErrorCode.PromoUsedUp);
    return promo;
  }

  private async markRedeemed(
    m: EntityManager,
    promo: PromoCode,
    userId: string,
    strict = true,
  ): Promise<void> {
    const res = await m.query<unknown[]>(
      `INSERT INTO promo_redemptions (promo_code_id, user_id) VALUES ($1, $2)
       ON CONFLICT DO NOTHING RETURNING user_id`,
      [promo.id, userId],
    );
    if (!res.length) {
      if (strict) throw new BadRequestException(ErrorCode.PromoAlreadyUsed);
      return;
    }
    await m.query('UPDATE promo_codes SET used = used + 1 WHERE id = $1', [
      promo.id,
    ]);
  }
}
