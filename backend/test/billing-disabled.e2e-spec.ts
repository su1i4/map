import { INestApplication } from '@nestjs/common';
import { join } from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import {
  importPuzzles,
  openPuzzleFile,
} from '../src/puzzles/import/puzzle-import';
import { createTestApp, resetDb } from './utils';

const SEED = join(__dirname, '..', 'seed', 'puzzles-seed.csv');

/** Тарифы выключены (как сейчас в проде): всё бесплатно, оплаты и промокодов нет. */
describe('Billing выключен (e2e)', () => {
  let app: INestApplication<App>;
  let db: DataSource;
  let token: string;
  let admin: string;
  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(DataSource);
  });
  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const as = (t: string) => ({ Authorization: `Bearer ${t}` });
  async function signup(email: string): Promise<string> {
    const res = await http()
      .post('/api/auth/register')
      .send({ email, password: 'Shahmat2026', displayName: 'Игрок' })
      .expect(201);
    return (res.body as { accessToken: string }).accessToken;
  }

  beforeEach(async () => {
    await resetDb(app);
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
    token = await signup('free@test.kg');
    await signup('boss@test.kg');
    await db.query(
      `UPDATE users SET role = 'admin' WHERE email = 'boss@test.kg'`,
    );
    admin = (
      (
        await http()
          .post('/api/auth/login')
          .send({ email: 'boss@test.kg', password: 'Shahmat2026' })
          .expect(200)
      ).body as { accessToken: string }
    ).accessToken;
  });

  it('статус: выключено; оплата, промокоды и тарифы — 404', async () => {
    expect((await http().get('/api/billing/status').expect(200)).body).toEqual({
      enabled: false,
    });
    await http().get('/api/billing/plans').expect(404);
    await http()
      .post('/api/billing/checkout')
      .set(as(token))
      .send({ period: 'month' })
      .expect(404);
    await http()
      .post('/api/billing/promo/redeem')
      .set(as(token))
      .send({ code: 'X' })
      .expect(404);
    await http().post('/api/billing/webhook').send({}).expect(404);
    await http().get('/api/admin/promo').set(as(admin)).expect(404);
  });

  it('нет дневных лимитов и закрытых курсов', async () => {
    const day = (
      await db.query<{ d: string }[]>(
        `SELECT to_char(now() AT TIME ZONE 'Asia/Bishkek', 'YYYY-MM-DD') AS d`,
      )
    )[0].d;
    const [{ id }] = await db.query<{ id: string }[]>(
      `SELECT id FROM users WHERE email = 'free@test.kg'`,
    );
    await db.query(
      `INSERT INTO usage_counters (user_id, day, kind, count) VALUES ($1, $2, 'puzzles', 500), ($1, $2, 'reviews', 500)`,
      [id, day],
    );
    await http()
      .post('/api/puzzles/next')
      .set(as(token))
      .send({ mode: 'rated' })
      .expect(200);
    await http().post('/api/billing/usage/review').set(as(token)).expect(200);
    for (let i = 1; i <= 5; i++) {
      await http()
        .post('/api/collections')
        .set(as(token))
        .send({ name: `К${i}` })
        .expect(201);
    }

    const c = (
      await http()
        .post('/api/admin/learn/courses')
        .set(as(admin))
        .send({
          slug: 'pro',
          level: 0,
          order: 1,
          title: 'Курс',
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
        slug: 'pro-1',
        order: 1,
        title: 'Урок',
        xp: 10,
        published: true,
        steps: [{ type: 'theory', text: 'Текст' }],
      })
      .expect(201);
    await http().get('/api/learn/lessons/pro-1').set(as(token)).expect(200);
    const map = (await http().get('/api/learn').set(as(token)).expect(200))
      .body as { premium: boolean };
    expect(map.premium).toBe(true);
  });
});
