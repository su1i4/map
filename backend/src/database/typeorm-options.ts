import { join } from 'node:path';
import { DataSourceOptions } from 'typeorm';

// В dev (ts-node) грузим .ts, в собранном dist — только .js
// (иначе в dist подхватятся ещё и .d.ts-файлы деклараций).
const ext = __filename.endsWith('.ts') ? 'ts' : 'js';

export function buildDataSourceOptions(url: string): DataSourceOptions {
  return {
    type: 'postgres',
    // gen_random_uuid() встроен в PostgreSQL 13+, расширение uuid-ossp не нужно
    uuidExtension: 'pgcrypto',
    url,
    entities: [join(__dirname, '..', '**', `*.entity.${ext}`)],
    migrations: [join(__dirname, 'migrations', `*.${ext}`)],
    synchronize: false,
    migrationsRun: false,
  };
}
