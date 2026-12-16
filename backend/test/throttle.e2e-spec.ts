import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { createTestApp, resetDb } from './utils';

describe('Rate limit (e2e)', () => {
  let app: INestApplication<App>;
  const original = process.env.AUTH_RATE_LIMIT;

  beforeAll(async () => {
    process.env.AUTH_RATE_LIMIT = '3';
    app = await createTestApp();
    await resetDb(app);
  });

  afterAll(async () => {
    if (original === undefined) delete process.env.AUTH_RATE_LIMIT;
    else process.env.AUTH_RATE_LIMIT = original;
    await app.close();
  });

  it('4-й вход в минуту с одного IP → 429', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 4; i++) {
      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'x@test.kg', password: 'Wrong12345' });
      statuses.push(res.status);
    }
    expect(statuses).toEqual([401, 401, 401, 429]);
  });

  it('refresh не попадает под строгий лимит входа', async () => {
    for (let i = 0; i < 6; i++) {
      const res = await request(app.getHttpServer()).post('/api/auth/refresh');
      expect(res.status).toBe(401);
    }
  });

  it('health не лимитируется', async () => {
    for (let i = 0; i < 10; i++) {
      await request(app.getHttpServer()).get('/api/health').expect(200);
    }
  });
});
