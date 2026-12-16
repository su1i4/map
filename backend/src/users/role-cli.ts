/**
 * Назначить роль пользователю:
 *   npm run user:role -- --email admin@site.kg --role admin
 * Роли: user, content_manager, admin
 */
import 'dotenv/config';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from '../database/typeorm-options';
import { UserRole } from './user.entity';

async function main(): Promise<void> {
  const arg = (n: string) => {
    const i = process.argv.indexOf(`--${n}`);
    return i >= 0 ? process.argv[i + 1] : undefined;
  };
  const email = arg('email')?.toLowerCase();
  const role = arg('role') as UserRole | undefined;
  if (!email || !role || !Object.values(UserRole).includes(role)) {
    console.error(
      'Использование: --email <email> --role user|content_manager|admin',
    );
    process.exit(1);
  }
  const ds = await new DataSource(
    buildDataSourceOptions(process.env.DATABASE_URL!),
  ).initialize();
  try {
    const res = await ds.query<[unknown[], number]>(
      'UPDATE users SET role = $1 WHERE email = $2',
      [role, email],
    );
    if (!res[1]) {
      console.error(`Пользователь ${email} не найден`);
      process.exit(1);
    }
    console.log(
      `${email} → ${role}. Перезайдите в аккаунт, чтобы роль применилась.`,
    );
  } finally {
    await ds.destroy();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
