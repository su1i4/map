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
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  setupApp(app);
  await app.init();
  return app;
}

export async function resetDb(app: INestApplication): Promise<void> {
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
