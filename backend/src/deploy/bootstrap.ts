/**
 * Подготовка базы при запуске на хостинге без консоли (Render free):
 *   node dist/deploy/bootstrap.js
 * 1. Миграции.  2. Уроки из seed/lessons/lessons.json (обновляются по slug).
 * 3. Задачи: если база пустая — стартовый набор seed/puzzles-seed.csv;
 *    если задан PUZZLES_URL (например https://database.lichess.org/lichess_db_puzzle.csv.zst)
 *    и задач меньше PUZZLES_LIMIT — подкачивает первые PUZZLES_LIMIT задач из файла Lichess,
 *    читая только начало файла (весь архив не скачивается).
 * Повторный запуск безопасен.
 */
import { config as loadEnv } from 'dotenv';
import { readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import { createZstdDecompress } from 'node:zlib';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from '../database/typeorm-options';
import { seedLessons } from '../learn/seed-cli';
import { importPuzzles, openPuzzleFile } from '../puzzles/import/puzzle-import';

const log = (msg: string) => console.log(`[bootstrap] ${msg}`);

async function countPuzzles(ds: DataSource): Promise<number> {
  const [{ n }] = await ds.query<{ n: string }[]>(
    'SELECT count(*)::text AS n FROM puzzles',
  );
  return Number(n);
}

async function importFromUrl(
  ds: DataSource,
  url: string,
  limit: number,
): Promise<void> {
  const abort = new AbortController();
  const res = await fetch(url, { signal: abort.signal });
  if (!res.ok || !res.body) throw new Error(`${url}: HTTP ${res.status}`);
  const raw = Readable.fromWeb(res.body as WebReadableStream<Uint8Array>);
  const input = url.endsWith('.zst') ? raw.pipe(createZstdDecompress()) : raw;
  // обрыв загрузки после лимита — штатный, его ошибки не нужны
  raw.on('error', () => undefined);
  input.on('error', () => undefined);
  try {
    const stats = await importPuzzles(ds, input, {
      minPopularity: 50,
      minPlays: 50,
      limit,
      source: 'lichess',
      batchSize: 1000,
      dryRun: false,
    });
    log(`Lichess: загружено ${stats.imported} задач`);
  } finally {
    abort.abort();
    raw.destroy();
    input.destroy();
  }
}

export async function bootstrap(ds: DataSource): Promise<void> {
  const migrations = await ds.runMigrations({ transaction: 'each' });
  log(`миграций применено: ${migrations.length}`);

  const lessons = await seedLessons(
    ds,
    JSON.parse(readFileSync('seed/lessons/lessons.json', 'utf8')) as Parameters<
      typeof seedLessons
    >[1],
  );
  log(`уроки: ${lessons.courses} курсов, ${lessons.lessons} уроков`);

  if ((await countPuzzles(ds)) === 0) {
    const s = await importPuzzles(ds, openPuzzleFile('seed/puzzles-seed.csv'), {
      minPopularity: -100,
      minPlays: 0,
      limit: null,
      source: 'seed',
      batchSize: 500,
      dryRun: false,
    });
    log(`стартовые задачи: ${s.imported}`);
  }

  const url = process.env.PUZZLES_URL;
  const limit = Number(process.env.PUZZLES_LIMIT ?? 20000);
  if (url && (await countPuzzles(ds)) < limit) {
    try {
      await importFromUrl(ds, url, limit);
    } catch (e) {
      // без большой базы сайт всё равно работает — не валим запуск
      log(
        `не удалось загрузить задачи: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }
  log(`задач в базе: ${await countPuzzles(ds)}`);
}

async function main(): Promise<void> {
  loadEnv();
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL не задан');
  const ds = await new DataSource(buildDataSourceOptions(url)).initialize();
  try {
    await bootstrap(ds);
  } finally {
    await ds.destroy();
  }
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
