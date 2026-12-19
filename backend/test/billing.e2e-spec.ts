import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'node:crypto';
import { join } from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import {
  importPuzzles,
  openPuzzleFile,
} from '../src/puzzles/import/puzzle-import';
import { LimitsService } from '../src/billing/limits.service';
import { createTestApp, resetDb } from './utils';

const SEED = join(__dirname, '..', 'seed', 'puzzles-seed.csv');
const DAY = 86_400_000;

interface Me {
  plan: 'free' | 'premium';
  premiumUntil: string | null;
  limits: {
    puzzlesPerDay: number | null;
    reviewsPerDay: number | null;
    collections: number;
  };
  usage: { puzzles: number; reviews: number };
}

describe('Billing (e2e)', () => {
  let app: INestApplication<App>;
  let db: DataSource;
  let secret: string;
  let user: string;
  let user2: string;
  let admin: string;

  beforeAll(async () => {
    app = await createTestApp();
    // Тарифы по умолчанию выключены (BILLING_ENABLED=false) — здесь проверяем их включёнными
    jest.spyOn(app.get(LimitsService), 'enabled').mockReturnValue(true);
    db = app.get(DataSource);
    secret = app
      .get(ConfigService)
      .getOrThrow<string>('PAYMENT_WEBHOOK_SECRET');
  });
  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const as = (t: string) => ({ Authorization: `Bearer ${t}` });
  async function signup(email: string, role?: string): Promise<string> {
    await http()
      .post('/api/auth/register')
      .send({ email, password: 'Shahmat2026', displayName: 'Игрок' })
      .expect(201);
    if (role)
      await db.query('UPDATE users SET role = $1 WHERE email = $2', [
        role,
        email,
      ]);
    const res = await http()
      .post('/api/auth/login')
      .send({ email, password: 'Shahmat2026' })
      .expect(200);
    return (res.body as { accessToken: string }).accessToken;
  }
  const me = async (t: string) =>
    (await http().get('/api/billing/me').set(as(t)).expect(200)).body as Me;
  const webhook = (body: object, signature?: string) => {
    const raw = JSON.stringify(body);
    return http()
      .post('/api/billing/webhook')
      .set('content-type', 'application/json')
      .set(
        'x-mock-signature',
        signature ?? createHmac('sha256', secret).update(raw).digest('hex'),
      )
      .send(raw);
  };
  const checkout = (t: string, body: object) =>
    http().post('/api/billing/checkout').set(as(t)).send(body);
  const daysLeft = (iso: string | null) =>
    iso ? (new Date(iso).getTime() - Date.now()) / DAY : 0;
  const createPromo = (body: object) =>
    http().post('/api/admin/promo').set(as(admin)).send(body);

  beforeEach(async () => {
    await resetDb(app);
    await db.query('DELETE FROM promo_codes');
    await db.query('DELETE FROM courses');
    await db.query('DELETE FROM daily_puzzles');
    await db.query('DELETE FROM puzzles');
    await importPuzzles(db, openPuzzleFile(SEED), {
      minPopularity: -100,
      minPlays: 0,
      limit: null,
      source: 'seed',
      batchSize: 50,
      dryRun: false,
    });
    user = await signup('free@test.kg');
    user2 = await signup('second@test.kg');
    admin = await signup('boss@test.kg', 'admin');
  });

  describe('тарифы и лимиты', () => {
    it('тарифы видны без входа, новый пользователь на Free', async () => {
      const plans = (await http().get('/api/billing/plans').expect(200))
        .body as {
        plans: { period: string; price: number; days: number }[];
        free: { puzzlesPerDay: number };
      };
      expect(plans.plans).toEqual([
        expect.objectContaining({ period: 'month', price: 399, days: 30 }),
        expect.objectContaining({ period: 'year', price: 2990, days: 365 }),
      ]);
      expect(plans.free.puzzlesPerDay).toBe(20);
      const m = await me(user);
      expect(m).toMatchObject({
        plan: 'free',
        premiumUntil: null,
        limits: { puzzlesPerDay: 20, reviewsPerDay: 3, collections: 3 },
        usage: { puzzles: 0, reviews: 0 },
      });
      // Персонал — без ограничений
      expect((await me(admin)).plan).toBe('premium');
      await http().get('/api/billing/me').expect(401);
    });

    it('дневной лимит задач: 403 с видом лимита, задача дня доступна', async () => {
      await http()
        .post('/api/puzzles/next')
        .set(as(user))
        .send({ mode: 'rated' })
        .expect(200);
      expect((await me(user)).usage.puzzles).toBe(1);
      const today = (
        await db.query<{ day: string }[]>(
          `SELECT to_char(day, 'YYYY-MM-DD') AS day FROM usage_counters LIMIT 1`,
        )
      )[0].day;
      await db.query(
        `UPDATE usage_counters SET count = 20 WHERE kind = 'puzzles' AND day = $1`,
        [today],
      );
      const res = await http()
        .post('/api/puzzles/next')
        .set(as(user))
        .send({ mode: 'theme', themes: ['mateIn1'] })
        .expect(403);
      expect(res.body).toMatchObject({
        message: 'DAILY_LIMIT_REACHED',
        kind: 'puzzles',
        limit: 20,
      });
      await http().post('/api/puzzles/daily/start').set(as(user)).expect(200);
      // У другого пользователя свой счётчик
      await http()
        .post('/api/puzzles/next')
        .set(as(user2))
        .send({ mode: 'rated' })
        .expect(200);
    });

    it('разборы партий: 3 в день, параллельные запросы не проходят сверх лимита', async () => {
      const results = await Promise.all(
        Array.from({ length: 6 }, () =>
          http().post('/api/billing/usage/review').set(as(user)),
        ),
      );
      const codes = results.map((r) => r.status).sort();
      expect(codes).toEqual([200, 200, 200, 403, 403, 403]);
      expect((await me(user)).usage.reviews).toBe(3);
    });

    it('Free: не больше 3 коллекций, Premium — больше', async () => {
      for (let i = 1; i <= 3; i++) {
        await http()
          .post('/api/collections')
          .set(as(user))
          .send({ name: `К${i}` })
          .expect(201);
      }
      const res = await http()
        .post('/api/collections')
        .set(as(user))
        .send({ name: 'К4' })
        .expect(403);
      expect(res.body).toMatchObject({
        message: 'PREMIUM_REQUIRED',
        kind: 'collections',
      });
      await createPromo({ code: 'WEEK', kind: 'days', value: 7 }).expect(201);
      await http()
        .post('/api/billing/promo/redeem')
        .set(as(user))
        .send({ code: 'week' })
        .expect(200);
      await http()
        .post('/api/collections')
        .set(as(user))
        .send({ name: 'К4' })
        .expect(201);
    });

    it('курс Premium закрыт для Free и открывается после оплаты', async () => {
      const c = (
        await http()
          .post('/api/admin/learn/courses')
          .set(as(admin))
          .send({
            slug: 'pro',
            level: 3,
            order: 1,
            title: 'Атака на короля',
            published: true,
            premium: true,
          })
          .expect(201)
      ).body as { id: string };
      await http()
        .post('/api/admin/learn/lessons')
        .set(as(admin))
        .send({
          courseId: c.id,
          slug: 'greek-gift',
          order: 1,
          title: 'Греческий дар',
          xp: 10,
          published: true,
          steps: [{ type: 'theory', text: 'Жертва слона на h7' }],
        })
        .expect(201);
      const map = (await http().get('/api/learn').set(as(user)).expect(200))
        .body as {
        premium: boolean;
        levels: { courses: { premium: boolean }[] }[];
      };
      expect(map.premium).toBe(false);
      expect(map.levels[0].courses[0].premium).toBe(true);
      const denied = await http()
        .get('/api/learn/lessons/greek-gift')
        .set(as(user))
        .expect(403);
      expect((denied.body as { message: string }).message).toBe(
        'PREMIUM_REQUIRED',
      );
      await http()
        .post('/api/learn/lessons/greek-gift/complete')
        .set(as(user))
        .send({ answers: [null] })
        .expect(403);
      // Админ видит курс без подписки
      await http()
        .get('/api/learn/lessons/greek-gift')
        .set(as(admin))
        .expect(200);

      const pay = (await checkout(user, { period: 'month' }).expect(200))
        .body as { paymentId: string };
      await http()
        .post(`/api/billing/mock/${pay.paymentId}/complete`)
        .set(as(user))
        .send({ status: 'succeeded' })
        .expect(200);
      await http()
        .get('/api/learn/lessons/greek-gift')
        .set(as(user))
        .expect(200);
    });
  });

  describe('оплата', () => {
    it('checkout → уведомление с подписью → Premium на 30 дней; повтор ничего не меняет', async () => {
      const res = (await checkout(user, { period: 'month' }).expect(200))
        .body as {
        paymentId: string;
        checkoutUrl: string;
        status: string;
      };
      expect(res.status).toBe('pending');
      expect(res.checkoutUrl).toContain(`payment=${res.paymentId}`);
      expect((await me(user)).plan).toBe('free');

      const body = { paymentId: `mock_${res.paymentId}`, status: 'succeeded' };
      await webhook(body, 'f'.repeat(64)).expect(400);
      await webhook(body, 'nope').expect(400);
      await webhook({ paymentId: 'mock_unknown', status: 'succeeded' }).expect(
        404,
      );
      const ok = await webhook(body).expect(200);
      expect(ok.body).toMatchObject({ status: 'succeeded' });
      const m = await me(user);
      expect(m.plan).toBe('premium');
      expect(daysLeft(m.premiumUntil)).toBeGreaterThan(29.9);
      expect(daysLeft(m.premiumUntil)).toBeLessThan(30.1);
      expect(m.limits.puzzlesPerDay).toBeNull();

      // Повторное уведомление и попытка «отменить» оплаченный платёж
      await webhook(body).expect(200);
      await webhook({ ...body, status: 'canceled' }).expect(200);
      expect((await me(user)).premiumUntil).toBe(m.premiumUntil);

      const payment = await http()
        .get(`/api/billing/payments/${res.paymentId}`)
        .set(as(user))
        .expect(200);
      expect(payment.body).toMatchObject({ status: 'succeeded', amount: 399 });
      await http()
        .get(`/api/billing/payments/${res.paymentId}`)
        .set(as(user2))
        .expect(404);

      // Год поверх месяца — продление от конца текущего срока
      const year = (await checkout(user, { period: 'year' }).expect(200))
        .body as { paymentId: string };
      await webhook({
        paymentId: `mock_${year.paymentId}`,
        status: 'succeeded',
      }).expect(200);
      const after = await me(user);
      expect(daysLeft(after.premiumUntil)).toBeGreaterThan(394.9);
      const list = (
        await http().get('/api/billing/payments').set(as(user)).expect(200)
      ).body as { period: string }[];
      expect(list.map((p) => p.period)).toEqual(['year', 'month']);
    });

    it('отмена на странице оплаты: Premium не выдан, второй раз — 409, чужой платёж — 404', async () => {
      const res = (await checkout(user, { period: 'month' }).expect(200))
        .body as { paymentId: string };
      await http()
        .post(`/api/billing/mock/${res.paymentId}/complete`)
        .set(as(user2))
        .send({ status: 'succeeded' })
        .expect(404);
      await http()
        .post(`/api/billing/mock/${res.paymentId}/complete`)
        .set(as(user))
        .send({ status: 'canceled' })
        .expect(200);
      await http()
        .post(`/api/billing/mock/${res.paymentId}/complete`)
        .set(as(user))
        .send({ status: 'succeeded' })
        .expect(409);
      expect((await me(user)).plan).toBe('free');
      await checkout(user, { period: 'week' }).expect(400);
    });
  });

  describe('промокоды', () => {
    it('создаёт только админ; код в верхнем регистре; дубль — 409', async () => {
      await http()
        .post('/api/admin/promo')
        .set(as(user))
        .send({ code: 'X100', kind: 'percent', value: 10 })
        .expect(403);
      const p = (
        await createPromo({
          code: 'chess20',
          kind: 'percent',
          value: 20,
        }).expect(201)
      ).body as { code: string; id: string };
      expect(p.code).toBe('CHESS20');
      await createPromo({ code: 'CHESS20', kind: 'days', value: 5 }).expect(
        409,
      );
      await createPromo({ code: 'BAD', kind: 'percent', value: 150 }).expect(
        400,
      );
      await createPromo({ code: 'a b', kind: 'days', value: 5 }).expect(400);
      const list = (
        await http().get('/api/admin/promo').set(as(admin)).expect(200)
      ).body as unknown[];
      expect(list).toHaveLength(1);
      await http()
        .patch(`/api/admin/promo/${p.id}`)
        .set(as(admin))
        .send({ active: false })
        .expect(200);
      const off = await http()
        .post('/api/billing/promo/check')
        .set(as(user))
        .send({ code: 'chess20' })
        .expect(400);
      expect((off.body as { message: string }).message).toBe('PROMO_INVALID');
    });

    it('скидка: цена со скидкой, списывается при оплате, один раз на пользователя, лимит использований', async () => {
      await createPromo({
        code: 'CHESS20',
        kind: 'percent',
        value: 20,
        maxUses: 1,
      }).expect(201);
      const check = await http()
        .post('/api/billing/promo/check')
        .set(as(user))
        .send({ code: ' chess20 ', period: 'month' })
        .expect(200);
      expect(check.body).toEqual({
        kind: 'percent',
        value: 20,
        price: 399,
        finalPrice: 319,
      });
      const pay = (
        await checkout(user, { period: 'month', promoCode: 'chess20' }).expect(
          200,
        )
      ).body as { paymentId: string };
      // Пока не оплачено — промокод не потрачен, второй пользователь может его проверить
      await http()
        .post('/api/billing/promo/check')
        .set(as(user2))
        .send({ code: 'CHESS20' })
        .expect(200);
      await webhook({
        paymentId: `mock_${pay.paymentId}`,
        status: 'succeeded',
      }).expect(200);
      const payment = await http()
        .get(`/api/billing/payments/${pay.paymentId}`)
        .set(as(user))
        .expect(200);
      expect((payment.body as { amount: number }).amount).toBe(319);

      const again = await http()
        .post('/api/billing/promo/check')
        .set(as(user))
        .send({ code: 'CHESS20' })
        .expect(400);
      expect((again.body as { message: string }).message).toBe(
        'PROMO_ALREADY_USED',
      );
      const usedUp = await http()
        .post('/api/billing/promo/check')
        .set(as(user2))
        .send({ code: 'CHESS20' })
        .expect(400);
      expect((usedUp.body as { message: string }).message).toBe(
        'PROMO_USED_UP',
      );
    });

    it('дни Premium, просроченный код, не тот вид, 100% скидка без оплаты', async () => {
      await createPromo({ code: 'FREE7', kind: 'days', value: 7 }).expect(201);
      await createPromo({ code: 'HALF', kind: 'percent', value: 50 }).expect(
        201,
      );
      await createPromo({ code: 'GIFT', kind: 'percent', value: 100 }).expect(
        201,
      );
      await createPromo({
        code: 'OLD',
        kind: 'days',
        value: 7,
        expiresAt: new Date(Date.now() - 1000).toISOString(),
      }).expect(201);

      const r = await http()
        .post('/api/billing/promo/redeem')
        .set(as(user))
        .send({ code: 'free7' })
        .expect(200);
      expect(
        daysLeft((r.body as { premiumUntil: string }).premiumUntil),
      ).toBeGreaterThan(6.9);
      await http()
        .post('/api/billing/promo/redeem')
        .set(as(user))
        .send({ code: 'FREE7' })
        .expect(400);
      const wrong = await http()
        .post('/api/billing/promo/redeem')
        .set(as(user))
        .send({ code: 'HALF' })
        .expect(400);
      expect((wrong.body as { message: string }).message).toBe(
        'PROMO_WRONG_KIND',
      );
      await checkout(user2, { period: 'month', promoCode: 'FREE7' }).expect(
        400,
      );
      const old = await http()
        .post('/api/billing/promo/redeem')
        .set(as(user2))
        .send({ code: 'OLD' })
        .expect(400);
      expect((old.body as { message: string }).message).toBe('PROMO_EXPIRED');

      const gift = (
        await checkout(user2, { period: 'year', promoCode: 'gift' }).expect(200)
      ).body as {
        status: string;
        checkoutUrl: string | null;
        premiumUntil: string;
      };
      expect(gift).toMatchObject({ status: 'succeeded', checkoutUrl: null });
      expect(daysLeft(gift.premiumUntil)).toBeGreaterThan(364.9);
      expect((await me(user2)).plan).toBe('premium');
    });
  });
});
