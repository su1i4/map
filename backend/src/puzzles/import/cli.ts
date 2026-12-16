/**
 * Импорт задач Lichess:
 *   npm run puzzles:import -- --file lichess_db_puzzle.csv.zst
 * Опции: --limit N  --min-popularity 50  --min-plays 50  --source lichess|seed  --dry-run
 * Повторный запуск безопасен: задачи обновляются по id.
 */
import 'dotenv/config';
import { existsSync } from 'node:fs';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from '../../database/typeorm-options';
import { importPuzzles, openPuzzleFile } from './puzzle-import';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main(): Promise<void> {
  const file = arg('file');
  if (!file || !existsSync(file)) {
    console.error('Укажите файл: --file lichess_db_puzzle.csv.zst');
    process.exit(1);
  }
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL не задан');
  const source = arg('source') === 'seed' ? 'seed' : 'lichess';
  const dataSource = await new DataSource(
    buildDataSourceOptions(url),
  ).initialize();
  const started = Date.now();
  try {
    const stats = await importPuzzles(dataSource, openPuzzleFile(file), {
      minPopularity: Number(
        arg('min-popularity') ?? (source === 'seed' ? -100 : 50),
      ),
      minPlays: Number(arg('min-plays') ?? (source === 'seed' ? 0 : 50)),
      limit: arg('limit') ? Number(arg('limit')) : null,
      source,
      batchSize: 1000,
      dryRun: process.argv.includes('--dry-run'),
      onProgress: (s) => {
        if (s.imported % 50_000 < 1000) {
          console.log(`… прочитано ${s.read}, загружено ${s.imported}`);
        }
      },
    });
    const sec = ((Date.now() - started) / 1000).toFixed(1);
    console.log(
      `Готово за ${sec} с: прочитано ${stats.read}, загружено ${stats.imported}, ` +
        `битых ${stats.skippedInvalid}, отсеяно фильтрами ${stats.skippedFiltered}`,
    );
  } finally {
    await dataSource.destroy();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
