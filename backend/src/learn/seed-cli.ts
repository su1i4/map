/**
 * Загрузка уроков из JSON (seed/lessons/lessons.json):
 *   npm run lessons:seed            (dev)
 *   npm run lessons:seed:prod       (после npm run build)
 * Курсы и уроки обновляются по slug, всё публикуется. Каждый шаг проверяется тем же валидатором, что и в админке.
 */
import { config as loadEnv } from 'dotenv';
import { readFileSync } from 'node:fs';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from '../database/typeorm-options';
import { Course, Lesson } from './learn.entity';
import { StepValidationError, validateSteps } from './steps';

interface SeedFile {
  courses: {
    slug: string;
    level: number;
    order: number;
    title: string;
    description?: string;
    lessons: {
      slug: string;
      order: number;
      title: string;
      summary?: string;
      xp: number;
      steps: unknown[];
    }[];
  }[];
}

export async function seedLessons(
  ds: DataSource,
  data: SeedFile,
): Promise<{ courses: number; lessons: number }> {
  // сначала проверяем всё, потом пишем — чтобы не залить половину
  for (const c of data.courses) {
    for (const l of c.lessons) {
      try {
        validateSteps(l.steps);
      } catch (e) {
        const step =
          e instanceof StepValidationError ? ` шаг ${e.stepIndex + 1}` : '';
        throw new Error(
          `Урок «${l.slug}»${step}: ${e instanceof Error ? e.message : String(e)}`,
        );
      }
    }
  }
  let lessons = 0;
  await ds.transaction(async (m) => {
    for (const c of data.courses) {
      const courseRepo = m.getRepository(Course);
      let course = await courseRepo.findOneBy({ slug: c.slug });
      course = courseRepo.merge(course ?? courseRepo.create(), {
        slug: c.slug,
        level: c.level,
        order: c.order,
        title: c.title,
        description: c.description ?? '',
        published: true,
      });
      course = await courseRepo.save(course);
      const lessonRepo = m.getRepository(Lesson);
      for (const l of c.lessons) {
        const existing = await lessonRepo.findOneBy({ slug: l.slug });
        await lessonRepo.save(
          lessonRepo.merge(existing ?? lessonRepo.create(), {
            courseId: course.id,
            slug: l.slug,
            order: l.order,
            title: l.title,
            summary: l.summary ?? '',
            xp: l.xp,
            steps: validateSteps(l.steps),
            published: true,
          }),
        );
        lessons++;
      }
    }
  });
  return { courses: data.courses.length, lessons };
}

async function main(): Promise<void> {
  // .env грузим только при запуске из консоли: модуль импортируют и тесты
  loadEnv();
  const i = process.argv.indexOf('--file');
  const file = i >= 0 ? process.argv[i + 1] : 'seed/lessons/lessons.json';
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL не задан');
  const ds = await new DataSource(buildDataSourceOptions(url)).initialize();
  try {
    const r = await seedLessons(
      ds,
      JSON.parse(readFileSync(file, 'utf8')) as SeedFile,
    );
    console.log(`Готово: курсов ${r.courses}, уроков ${r.lessons}`);
  } finally {
    await ds.destroy();
  }
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
