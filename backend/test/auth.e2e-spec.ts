import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { createTestApp, getRefreshCookie, resetDb } from './utils';

interface AuthBody {
  accessToken: string;
  expiresIn: number;
  user: Record<string, unknown> & { id: string; email: string };
}
interface ErrorBody {
  message: string;
  errors?: { field: string; codes: string[] }[];
}

const PASSWORD = 'Shahmat2026';

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  let db: DataSource;

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(DataSource);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDb(app);
  });

  const http = () => request(app.getHttpServer());

  async function register(email = 'player@test.kg', password = PASSWORD) {
    const res = await http()
      .post('/api/auth/register')
      .send({ email, password, displayName: 'Игрок' });
    expect(res.status).toBe(201);
    const cookie = getRefreshCookie(res.headers['set-cookie']);
    expect(cookie).not.toBeNull();
    return { body: res.body as AuthBody, cookie: cookie!.value };
  }

  const refreshWith = (cookie: string) =>
    http()
      .post('/api/auth/refresh')
      .set('Cookie', `rt=${encodeURIComponent(cookie)}`);

  describe('health', () => {
    it('GET /api/health → ok', async () => {
      const res = await http().get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: 'ok', db: 'up' });
    });
  });

  describe('register', () => {
    it('создаёт пользователя, отдаёт токен и безопасную cookie', async () => {
      const res = await http().post('/api/auth/register').send({
        email: '  Player@Test.KG ',
        password: PASSWORD,
        displayName: '  Сулайман  ',
      });
      expect(res.status).toBe(201);
      const body = res.body as AuthBody;
      expect(typeof body.accessToken).toBe('string');
      expect(body.expiresIn).toBe(900);
      expect(body.user).toMatchObject({
        email: 'player@test.kg',
        displayName: 'Сулайман',
        role: 'user',
        locale: 'ru',
      });
      expect(body.user).not.toHaveProperty('passwordHash');
      expect(body.user).not.toHaveProperty('failedLoginAttempts');
      expect(res.headers['cache-control']).toBe('no-store');

      const cookie = getRefreshCookie(res.headers['set-cookie']);
      expect(cookie).not.toBeNull();
      expect(cookie!.raw).toMatch(/HttpOnly/i);
      expect(cookie!.raw).toMatch(/SameSite=Strict/i);
      expect(cookie!.raw).toMatch(/Path=\/api\/auth/i);
      expect(cookie!.raw).toMatch(/Expires=/i);

      const setCookies = ([] as string[]).concat(
        res.headers['set-cookie'] ?? [],
      );
      const hint = setCookies.find((c) => c.startsWith('hs='));
      expect(hint).toMatch(/^hs=1;/);
      expect(hint).toMatch(/Path=\//);
      expect(hint).not.toMatch(/HttpOnly/i);

      const [row] = await db.query<{ password_hash: string }[]>(
        'SELECT password_hash FROM users',
      );
      expect(row.password_hash.startsWith('$argon2id$')).toBe(true);
    });

    it('409 EMAIL_TAKEN — тот же email в другом регистре', async () => {
      await register('player@test.kg');
      const res = await http().post('/api/auth/register').send({
        email: 'PLAYER@test.kg',
        password: PASSWORD,
        displayName: 'Другой',
      });
      expect(res.status).toBe(409);
      expect((res.body as ErrorBody).message).toBe('EMAIL_TAKEN');
      const [{ count }] = await db.query<{ count: string }[]>(
        'SELECT count(*) FROM users',
      );
      expect(count).toBe('1');
    });

    it('400 с кодами ошибок по полям', async () => {
      const res = await http()
        .post('/api/auth/register')
        .send({ email: 'not-an-email', password: 'short', displayName: 'A' });
      expect(res.status).toBe(400);
      const body = res.body as ErrorBody;
      expect(body.message).toBe('VALIDATION_FAILED');
      const byField = Object.fromEntries(
        body.errors!.map((e) => [e.field, e.codes]),
      );
      expect(byField.email).toContain('INVALID_EMAIL');
      expect(byField.password).toContain('PASSWORD_TOO_SHORT');
      expect(byField.displayName).toContain('INVALID_DISPLAY_NAME');
    });

    it.each([
      ['onlyletters', 'PASSWORD_TOO_WEAK'],
      ['12345678', 'PASSWORD_TOO_WEAK'],
      ['a1'.repeat(65), 'PASSWORD_TOO_LONG'],
    ])('пароль %s → %s', async (password, code) => {
      const res = await http()
        .post('/api/auth/register')
        .send({ email: 'p@test.kg', password, displayName: 'Игрок' });
      expect(res.status).toBe(400);
      const pw = (res.body as ErrorBody).errors!.find(
        (e) => e.field === 'password',
      );
      expect(pw?.codes).toContain(code);
    });

    it('кириллица в пароле считается буквой', async () => {
      await register('cyr@test.kg', 'шахматы2026');
    });

    it('400 на лишние поля (нельзя выдать себе роль)', async () => {
      const res = await http().post('/api/auth/register').send({
        email: 'p@test.kg',
        password: PASSWORD,
        displayName: 'Игрок',
        role: 'admin',
      });
      expect(res.status).toBe(400);
    });
  });

  describe('login', () => {
    it('успешный вход, токен работает на /me', async () => {
      await register();
      const res = await http()
        .post('/api/auth/login')
        .send({ email: 'PLAYER@test.kg', password: PASSWORD });
      expect(res.status).toBe(200);
      const body = res.body as AuthBody;
      expect(getRefreshCookie(res.headers['set-cookie'])).not.toBeNull();

      const me = await http()
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${body.accessToken}`);
      expect(me.status).toBe(200);
      expect(me.body).toMatchObject({ email: 'player@test.kg' });
      expect(me.body).not.toHaveProperty('passwordHash');
    });

    it('одинаковый ответ на неверный пароль и неизвестный email', async () => {
      await register();
      const wrongPass = await http()
        .post('/api/auth/login')
        .send({ email: 'player@test.kg', password: 'Wrong12345' });
      const unknown = await http()
        .post('/api/auth/login')
        .send({ email: 'nobody@test.kg', password: 'Wrong12345' });
      expect(wrongPass.status).toBe(401);
      expect(unknown.status).toBe(401);
      expect((wrongPass.body as ErrorBody).message).toBe('INVALID_CREDENTIALS');
      expect((unknown.body as ErrorBody).message).toBe('INVALID_CREDENTIALS');
    });

    it('блокировка после 5 неудач, даже с верным паролем; снятие по времени', async () => {
      await register();
      for (let i = 0; i < 5; i++) {
        const r = await http()
          .post('/api/auth/login')
          .send({ email: 'player@test.kg', password: 'Wrong12345' });
        expect(r.status).toBe(401);
      }
      const locked = await http()
        .post('/api/auth/login')
        .send({ email: 'player@test.kg', password: PASSWORD });
      expect(locked.status).toBe(429);
      expect((locked.body as ErrorBody).message).toBe('ACCOUNT_LOCKED');

      // «Прошло» 15 минут
      await db.query(
        `UPDATE users SET locked_until = now() - interval '1 second'`,
      );
      const ok = await http()
        .post('/api/auth/login')
        .send({ email: 'player@test.kg', password: PASSWORD });
      expect(ok.status).toBe(200);
      const [row] = await db.query<
        { failed_login_attempts: number; locked_until: Date | null }[]
      >('SELECT failed_login_attempts, locked_until FROM users');
      expect(row.failed_login_attempts).toBe(0);
      expect(row.locked_until).toBeNull();
    });

    it('успешный вход сбрасывает счётчик неудач', async () => {
      await register();
      for (let i = 0; i < 4; i++) {
        await http()
          .post('/api/auth/login')
          .send({ email: 'player@test.kg', password: 'Wrong12345' });
      }
      await http()
        .post('/api/auth/login')
        .send({ email: 'player@test.kg', password: PASSWORD })
        .expect(200);
      // Ещё одна ошибка не должна сразу блокировать
      await http()
        .post('/api/auth/login')
        .send({ email: 'player@test.kg', password: 'Wrong12345' })
        .expect(401);
      await http()
        .post('/api/auth/login')
        .send({ email: 'player@test.kg', password: PASSWORD })
        .expect(200);
    });
  });

  describe('access token', () => {
    it('401 без токена', async () => {
      const res = await http().get('/api/auth/me');
      expect(res.status).toBe(401);
      expect((res.body as ErrorBody).message).toBe('UNAUTHORIZED');
    });

    it('401 на подделанный / чужой / alg=none токен', async () => {
      const { body } = await register();
      const [h, p] = body.accessToken.split('.');
      const tampered = `${h}.${p}.AAAA`;
      const foreign = new JwtService().sign(
        { sub: body.user.id, role: 'admin' },
        { secret: 'x'.repeat(40) },
      );
      const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${p}.`;
      for (const token of [tampered, foreign, none, 'garbage']) {
        await http()
          .get('/api/auth/me')
          .set('Authorization', `Bearer ${token}`)
          .expect(401);
      }
    });

    it('401 на просроченный токен', async () => {
      const { body } = await register();
      const expired = new JwtService().sign(
        {
          sub: body.user.id,
          role: 'user',
          exp: Math.floor(Date.now() / 1000) - 10,
        },
        { secret: process.env.JWT_ACCESS_SECRET },
      );
      await http()
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expired}`)
        .expect(401);
    });

    it('401 если пользователь удалён', async () => {
      const { body } = await register();
      await db.query('DELETE FROM users');
      await http()
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${body.accessToken}`)
        .expect(401);
    });
  });

  describe('refresh', () => {
    it('ротация: новый токен и новая cookie', async () => {
      const { cookie } = await register();
      const res = await refreshWith(cookie);
      expect(res.status).toBe(200);
      const next = getRefreshCookie(res.headers['set-cookie']);
      expect(next!.value).not.toBe(cookie);
      expect(typeof (res.body as AuthBody).accessToken).toBe('string');
      await refreshWith(next!.value).expect(200);
    });

    it('гонка вкладок: старый токен сразу после ротации → 401, но сессия жива', async () => {
      const { cookie } = await register();
      const first = await refreshWith(cookie).expect(200);
      const next = getRefreshCookie(first.headers['set-cookie'])!.value;
      await refreshWith(cookie).expect(401);
      await refreshWith(next).expect(200);
    });

    it('кража: повторное использование старого токена гасит всю семью', async () => {
      const { cookie } = await register();
      const first = await refreshWith(cookie).expect(200);
      const next = getRefreshCookie(first.headers['set-cookie'])!.value;
      // старый токен «использован» позже окна гонки
      await db.query(
        `UPDATE refresh_tokens SET revoked_at = now() - interval '1 minute' WHERE rotated = true`,
      );
      await refreshWith(cookie).expect(401);
      await refreshWith(next).expect(401);
    });

    it('параллельные refresh одним токеном — успешен ровно один', async () => {
      const { cookie } = await register();
      const results = await Promise.all([
        refreshWith(cookie),
        refreshWith(cookie),
        refreshWith(cookie),
      ]);
      const ok = results.filter((r) => r.status === 200);
      expect(ok).toHaveLength(1);
      // и выданный токен рабочий
      const next = getRefreshCookie(ok[0].headers['set-cookie'])!.value;
      await refreshWith(next).expect(200);
    });

    it('401 и очистка cookie: без cookie / мусор / чужой секрет / истёк', async () => {
      const { cookie } = await register();
      await http().post('/api/auth/refresh').expect(401);
      const bad = await refreshWith('garbage').expect(401);
      expect(String(bad.headers['set-cookie'])).toMatch(/rt=;/);
      const [id] = cookie.split('.');
      await refreshWith(`${id}.${'x'.repeat(43)}`).expect(401);

      await db.query(
        `UPDATE refresh_tokens SET expires_at = now() - interval '1 second'`,
      );
      await refreshWith(cookie).expect(401);
    });
  });

  describe('logout', () => {
    it('logout гасит сессию и чистит cookie', async () => {
      const { cookie } = await register();
      const res = await http()
        .post('/api/auth/logout')
        .set('Cookie', `rt=${encodeURIComponent(cookie)}`);
      expect(res.status).toBe(204);
      expect(String(res.headers['set-cookie'])).toMatch(/rt=;/);
      expect(String(res.headers['set-cookie'])).toMatch(/hs=;/);
      await refreshWith(cookie).expect(401);
    });

    it('logout без cookie — 204 (идемпотентно)', async () => {
      await http().post('/api/auth/logout').expect(204);
    });

    it('logout-all гасит все сессии пользователя, но не чужие', async () => {
      const a = await register('a@test.kg');
      const loginA = await http()
        .post('/api/auth/login')
        .send({ email: 'a@test.kg', password: PASSWORD })
        .expect(200);
      const a2 = getRefreshCookie(loginA.headers['set-cookie'])!.value;
      const b = await register('b@test.kg');

      await http()
        .post('/api/auth/logout-all')
        .set('Authorization', `Bearer ${a.body.accessToken}`)
        .expect(204);
      await refreshWith(a.cookie).expect(401);
      await refreshWith(a2).expect(401);
      await refreshWith(b.cookie).expect(200);
    });

    it('logout-all требует access-токен', async () => {
      await http().post('/api/auth/logout-all').expect(401);
    });
  });
});
