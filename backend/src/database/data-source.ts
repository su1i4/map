import 'dotenv/config';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from './typeorm-options';

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error('DATABASE_URL is not set');
}

/** Используется только CLI TypeORM (migration:generate / run / revert). */
export default new DataSource(buildDataSourceOptions(url));
