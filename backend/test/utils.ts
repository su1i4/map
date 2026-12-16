import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/app.setup';

export async function createTestApp(): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>({
    rawBody: true,
  });
  setupApp(app);
  await app.init();
  await assertTestDatabase(app);
  return app;
}

/**
 * Защита: тесты чистят таблицы, поэтому работаем только с базой *_test.
 * Если из-за ошибки в окружении подхватится рабочая база — тесты упадут, а не сотрут данные.
 */
async function assertTestDatabase(app: INestApplication): Promise<void> {
  const [{ db }] = await app
    .get(DataSource)
    .query<{ db: string }[]>('SELECT current_database() AS db');
  if (!db.endsWith('_test')) {
    await app.close();
    throw new Error(
      `Тесты запущены не на тестовой базе (${db}). Проверьте DATABASE_URL в .env.test`,
    );
  }
}

export async function resetDb(app: INestApplication): Promise<void> {
  await assertTestDatabase(app);
  await app
    .get(DataSource)
    .query('TRUNCATE TABLE "refresh_tokens", "users" RESTART IDENTITY CASCADE');
}

/** Достаёт значение refresh-cookie из ответа. */
export function getRefreshCookie(
  setCookie: string | string[] | undefined,
): { value: string; raw: string } | null {
  const list = Array.isArray(setCookie)
    ? setCookie
    : setCookie
      ? [setCookie]
      : [];
  const raw = list.find((c) => c.startsWith('rt='));
  if (!raw) return null;
  const value = decodeURIComponent(raw.split(';')[0].slice(3));
  return { value, raw };
}
