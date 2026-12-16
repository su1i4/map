import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { seedLessons } from '../src/learn/seed-cli';
import type { LessonStep } from '../src/learn/steps';
import { createTestApp, resetDb } from './utils';

const MATE1 = '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1';

describe('Learn (e2e)', () => {
  let app: INestApplication<App>;
  let db: DataSource;
  let admin: string;
  let user: string;

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(DataSource);
  });
  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const as = (t: string) => ({ Authorization: `Bearer ${t}` });
  async function signup(email: string, role?: string): Promise<string> {
    const reg = await http()
      .post('/api/auth/register')
      .send({ email, password: 'Shahmat2026', displayName: 'Ученик' });
    expect(reg.status).toBe(201);
    if (role)
      await db.query('UPDATE users SET role = $1 WHERE email = $2', [
        role,
        email,
      ]);
    const res = await http()
      .post('/api/auth/login')
      .send({ email, password: 'Shahmat2026' })
      .expect(200);
    return (res.body as { accessToken: string }).accessToken;
  }

  const lessonBody = (
    courseId: string,
    slug: string,
    order: number,
    extra: object = {},
  ) => ({
    courseId,
    slug,
    order,
    title: `Урок ${slug}`,
    xp: 10,
    published: true,
    steps: [
      { type: 'theory', text: 'Ладья ходит по прямым' },
      {
        type: 'findMove',
        text: 'Поставьте мат',
        fen: MATE1,
        solution: ['a1a8'],
      },
      {
        type: 'choice',
        question: 'Это мат?',
        options: ['Да', 'Нет'],
        correct: 0,
      },
    ],
    ...extra,
  });

  async function seed(): Promise<{ courseId: string; lessons: string[] }> {
    const c = await http()
      .post('/api/admin/learn/courses')
      .set(as(admin))
      .send({
        slug: 'basics',
        level: 0,
        order: 1,
        title: 'Основы',
        published: true,
      })
      .expect(201);
    const courseId = (c.body as { id: string }).id;
    const ids: string[] = [];
    for (const [i, slug] of ['rook', 'mate', 'draft'].entries()) {
      const res = await http()
        .post('/api/admin/learn/lessons')
        .set(as(admin))
        .send(
          lessonBody(
            courseId,
            slug,
            i,
            slug === 'draft' ? { published: false } : {},
          ),
        )
        .expect(201);
      ids.push((res.body as { id: string }).id);
    }
    return { courseId, lessons: ids };
  }

  beforeEach(async () => {
    await resetDb(app);
    await db.query('DELETE FROM courses');
    admin = await signup('admin@test.kg', 'admin');
    user = await signup('user@test.kg');
  });

  describe('админка', () => {
    it('обычному пользователю — 403, гостю — 401', async () => {
      await http().get('/api/admin/learn/courses').set(as(user)).expect(403);
      await http().get('/api/admin/learn/courses').expect(401);
      await http()
        .post('/api/admin/learn/courses')
        .set(as(user))
        .send({ slug: 'x', level: 0, order: 0, title: 'X' })
        .expect(403);
    });

    it('контент-менеджеру можно', async () => {
      const cm = await signup('cm@test.kg', 'content_manager');
      await http().get('/api/admin/learn/courses').set(as(cm)).expect(200);
    });

    it('кривой шаг → 400 с номером шага и причиной', async () => {
      const { courseId } = await seed();
      const bad = lessonBody(courseId, 'bad', 9);
      (bad.steps as unknown[])[1] = {
        type: 'findMove',
        text: 'x',
        fen: MATE1,
        solution: ['a1a9'],
      };
      const res = await http()
        .post('/api/admin/learn/lessons')
        .set(as(admin))
        .send(bad)
        .expect(400);
      expect(res.body).toMatchObject({
        message: 'INVALID_STEPS',
        stepIndex: 1,
      });
    });

    it('slug уникален; редактирование и удаление', async () => {
      const { courseId, lessons } = await seed();
      await http()
        .post('/api/admin/learn/lessons')
        .set(as(admin))
        .send(lessonBody(courseId, 'rook', 5))
        .expect(409);
      const upd = await http()
        .put(`/api/admin/learn/lessons/${lessons[0]}`)
        .set(as(admin))
        .send({ ...lessonBody(courseId, 'rook', 0), title: 'Новое название' })
        .expect(200);
      expect((upd.body as { title: string }).title).toBe('Новое название');
      const list = await http()
        .get('/api/admin/learn/courses')
        .set(as(admin))
        .expect(200);
      expect((list.body as { lessons: unknown[] }[])[0].lessons).toHaveLength(
        3,
      );
      await http()
        .delete(`/api/admin/learn/lessons/${lessons[2]}`)
        .set(as(admin))
        .expect(204);
      await http()
        .delete(`/api/admin/learn/courses/${courseId}`)
        .set(as(admin))
        .expect(204);
      const [{ count }] = await db.query<{ count: string }[]>(
        'SELECT count(*) FROM lessons',
      );
      expect(count).toBe('0');
    });
  });

  describe('обучение', () => {
    it('карта: черновики скрыты, первый урок открыт, второй закрыт', async () => {
      await seed();
      const res = await http().get('/api/learn').set(as(user)).expect(200);
      const body = res.body as {
        xp: number;
        levels: {
          level: number;
          title: string;
          courses: { lessons: { slug: string; status: string }[] }[];
        }[];
      };
      expect(body.xp).toBe(0);
      expect(body.levels[0].title).toBe('Знакомство с шахматами');
      expect(
        body.levels[0].courses[0].lessons.map((l) => [l.slug, l.status]),
      ).toEqual([
        ['rook', 'available'],
        ['mate', 'locked'],
      ]);
      await http().get('/api/learn/lessons/mate').set(as(user)).expect(403);
      await http().get('/api/learn/lessons/draft').set(as(user)).expect(404);
    });

    it('урок отдаётся целиком, со следующим уроком', async () => {
      await seed();
      const res = await http()
        .get('/api/learn/lessons/rook')
        .set(as(user))
        .expect(200);
      expect(res.body).toMatchObject({
        slug: 'rook',
        course: { slug: 'basics', level: 0 },
        progress: { status: 'available', stepIndex: 0 },
        nextLesson: { slug: 'mate' },
      });
      expect((res.body as { steps: unknown[] }).steps).toHaveLength(3);
    });

    it('прогресс сохраняется для продолжения', async () => {
      await seed();
      await http()
        .put('/api/learn/lessons/rook/progress')
        .set(as(user))
        .send({ stepIndex: 2 })
        .expect(204);
      const res = await http()
        .get('/api/learn/lessons/rook')
        .set(as(user))
        .expect(200);
      expect(res.body).toMatchObject({
        progress: { status: 'in_progress', stepIndex: 2 },
      });
    });

    it('ответы проверяет сервер: провал не открывает следующий урок', async () => {
      await seed();
      const res = await http()
        .post('/api/learn/lessons/rook/complete')
        .set(as(user))
        .send({ answers: [null, { moves: ['a1a2'] }, { option: 1 }] })
        .expect(200);
      expect(res.body).toMatchObject({ passed: false, score: 0, xpGained: 0 });
      await http().get('/api/learn/lessons/mate').set(as(user)).expect(403);
    });

    it('прохождение: XP один раз, следующий урок открывается', async () => {
      await seed();
      const ok = { answers: [null, { moves: ['a1a8'] }, { option: 0 }] };
      const first = await http()
        .post('/api/learn/lessons/rook/complete')
        .set(as(user))
        .send(ok)
        .expect(200);
      expect(first.body).toMatchObject({
        passed: true,
        score: 100,
        xpGained: 10,
        xp: 10,
        perStep: [null, true, true],
      });
      const again = await http()
        .post('/api/learn/lessons/rook/complete')
        .set(as(user))
        .send(ok)
        .expect(200);
      expect(again.body).toMatchObject({ passed: true, xpGained: 0, xp: 10 });
      await http().get('/api/learn/lessons/mate').set(as(user)).expect(200);
      const map = await http().get('/api/learn').set(as(user)).expect(200);
      expect(JSON.stringify(map.body)).toContain('"status":"completed"');
    });

    it('частично верно: 50% — не сдал, лучший результат запоминается', async () => {
      await seed();
      const res = await http()
        .post('/api/learn/lessons/rook/complete')
        .set(as(user))
        .send({ answers: [null, { moves: ['a1a8'] }, { option: 1 }] })
        .expect(200);
      expect(res.body).toMatchObject({ passed: false, score: 50 });
      const lesson = await http()
        .get('/api/learn/lessons/rook')
        .set(as(user))
        .expect(200);
      expect(lesson.body).toMatchObject({ progress: { bestScore: 50 } });
    });

    it('админ видит все уроки открытыми', async () => {
      await seed();
      await http().get('/api/learn/lessons/mate').set(as(admin)).expect(200);
    });

    it('нужна авторизация', async () => {
      await http().get('/api/learn').expect(401);
    });
  });

  describe('стартовый контент', () => {
    it('загружается и каждый урок проходится правильными ответами по порядку', async () => {
      const data = JSON.parse(
        readFileSync(
          join(__dirname, '..', 'seed', 'lessons', 'lessons.json'),
          'utf8',
        ),
      ) as Parameters<typeof seedLessons>[1];
      const r = await seedLessons(db, data);
      expect(r).toEqual({ courses: 4, lessons: 20 });
      // повторная загрузка не плодит дубли
      await seedLessons(db, data);
      const [{ count }] = await db.query<{ count: string }[]>(
        'SELECT count(*) FROM lessons',
      );
      expect(count).toBe('20');

      // админ видит все уроки: уроки с матом против движка тут не пройти, а следующие за ними иначе закрыты
      const slugs = data.courses.flatMap((c) => c.lessons.map((l) => l.slug));
      for (const slug of slugs) {
        const lesson = await http()
          .get(`/api/learn/lessons/${slug}`)
          .set(as(admin))
          .expect(200);
        const steps = (lesson.body as { steps: LessonStep[] }).steps;
        const answers = steps.map((st) => {
          switch (st.type) {
            case 'findMove':
              return { moves: st.solution.filter((_, i) => i % 2 === 0) };
            case 'choice':
              return { option: st.correct };
            case 'clickSquares':
              return { squares: st.squares };
            case 'placePiece':
              return { square: st.squares[0] };
            case 'playOut':
              // превращение — в один ход; мат против движка тут не сыграть
              return st.goal === 'promote' ? { moves: ['b7b8q'] } : null;
            default:
              return null;
          }
        });
        const res = await http()
          .post(`/api/learn/lessons/${slug}/complete`)
          .set(as(admin))
          .send({ answers })
          .expect(200);
        const body = res.body as {
          passed: boolean;
          perStep: (boolean | null)[];
        };
        const wrong = body.perStep
          .map((ok, i) =>
            ok === false && steps[i].type !== 'playOut' ? i : -1,
          )
          .filter((i) => i >= 0);
        expect({ slug, wrong }).toEqual({ slug, wrong: [] });
        const hasMatePlayOut = steps.some(
          (st) => st.type === 'playOut' && st.goal === 'mate',
        );
        if (!hasMatePlayOut)
          expect({ slug, passed: body.passed }).toEqual({ slug, passed: true });
      }
    });
  });
});
