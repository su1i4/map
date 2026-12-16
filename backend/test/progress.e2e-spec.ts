import { INestApplication } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { seedLessons } from '../src/learn/seed-cli';
import {
  importPuzzles,
  openPuzzleFile,
} from '../src/puzzles/import/puzzle-import';
import { createTestApp, resetDb } from './utils';

interface Started {
  attemptId: string;
  rated: boolean;
  puzzle: { id: string; rating: number };
}
interface MoveRes {
  result: 'correct' | 'wrong';
  reply: string | null;
  solved: boolean;
  nextPly: number;
}
interface QueueItem {
  id: string;
  kind: 'puzzle' | 'lesson_step' | 'game_move';
  puzzle?: { puzzleId: string };
  lessonStep?: { lessonSlug: string; step: { type: string } };
  gameMove?: { gameId: string; ply: number; fen: string; played: string };
}
interface Queue {
  due: number;
  active: number;
  mastered: number;
  items: QueueItem[];
}

const SEED = join(__dirname, '..', 'seed', 'puzzles-seed.csv');
const LESSONS = join(__dirname, '..', 'seed', 'lessons', 'lessons.json');
const opts = {
  minPopularity: -100,
  minPlays: 0,
  limit: null,
  source: 'seed' as const,
  batchSize: 50,
  dryRun: false,
};

describe('Progress (e2e)', () => {
  let app: INestApplication<App>;
  let db: DataSource;
  let token: string;
  let token2: string;
  let userId: string;

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(DataSource);
  });
  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const as = (t: string) => ({ Authorization: `Bearer ${t}` });

  async function signup(email: string): Promise<string> {
    const res = await http()
      .post('/api/auth/register')
      .send({ email, password: 'Shahmat2026', displayName: 'Ученик' })
      .expect(201);
    return (res.body as { accessToken: string }).accessToken;
  }
  async function movesOf(id: string): Promise<string[]> {
    const [row] = await db.query<{ moves: string[] }[]>(
      'SELECT moves FROM puzzles WHERE id = $1',
      [id],
    );
    return row.moves;
  }
  async function solve(t: string, s: Started): Promise<void> {
    const moves = await movesOf(s.puzzle.id);
    let ply = 1;
    while (ply < moves.length) {
      const res = await http()
        .post(`/api/puzzles/attempts/${s.attemptId}/move`)
        .set(as(t))
        .send({ ply, uci: moves[ply] })
        .expect(200);
      const body = res.body as MoveRes;
      expect(body.result).toBe('correct');
      if (body.solved) return;
      ply = body.nextPly;
    }
  }
  const giveUp = (t: string, s: Started) =>
    http()
      .post(`/api/puzzles/attempts/${s.attemptId}/give-up`)
      .set(as(t))
      .expect(200);
  const nextPuzzle = async (t: string) =>
    (
      await http()
        .post('/api/puzzles/next')
        .set(as(t))
        .send({ mode: 'rated' })
        .expect(200)
    ).body as Started;
  const overview = async (t: string) =>
    (await http().get('/api/progress/overview').set(as(t)).expect(200))
      .body as {
      xp: number;
      level: { level: number };
      streak: { current: number; best: number; activeToday: boolean };
      today: string;
      activity: { day: string; puzzles: number; total: number }[];
      puzzles: { solved: number; attempts: number };
      skills: { key: string; attempts: number; percent: number | null }[];
      phases: { phase: string; moves: number; blunders: number }[];
      games: { finished: number; wins: number; losses: number };
      reviews: { due: number };
      lessons: {
        completed: number;
        total: number;
        next: { slug: string } | null;
      };
      achievements: { code: string; unlockedAt: string | null }[];
      recommendations: { kind: string; href: string }[];
    };
  const queue = async (t: string) =>
    (await http().get('/api/reviews/queue').set(as(t)).expect(200))
      .body as Queue;

  beforeEach(async () => {
    await resetDb(app);
    await db.query('DELETE FROM daily_puzzles');
    await db.query('DELETE FROM puzzles');
    await db.query('DELETE FROM courses');
    await importPuzzles(db, openPuzzleFile(SEED), opts);
    token = await signup('student@test.kg');
    token2 = await signup('other@test.kg');
    [{ id: userId }] = await db.query<{ id: string }[]>(
      `SELECT id FROM users WHERE email = 'student@test.kg'`,
    );
  });

  describe('XP, серия и достижения', () => {
    it('решённая задача даёт опыт, день активности и достижение', async () => {
      await solve(token, await nextPuzzle(token));
      const o = await overview(token);
      expect(o.xp).toBe(5);
      expect(o.streak).toEqual({ current: 1, best: 1, activeToday: true });
      expect(o.activity.find((d) => d.day === o.today)?.puzzles).toBe(1);
      expect(o.puzzles).toMatchObject({ solved: 1, attempts: 1 });
      expect(
        o.achievements.find((a) => a.code === 'puzzle_1')?.unlockedAt,
      ).not.toBeNull();

      const unseen = await http()
        .get('/api/progress/achievements/unseen')
        .set(as(token))
        .expect(200);
      expect((unseen.body as { code: string }[]).map((a) => a.code)).toEqual([
        'puzzle_1',
      ]);
      await http()
        .post('/api/progress/achievements/seen')
        .set(as(token))
        .send({})
        .expect(204);
      const after = await http()
        .get('/api/progress/achievements/unseen')
        .set(as(token))
        .expect(200);
      expect(after.body).toEqual([]);

      // У другого пользователя ничего нет
      const o2 = await overview(token2);
      expect(o2.xp).toBe(0);
      expect(o2.streak.current).toBe(0);
    });

    it('серия: вчера → +1, пропуск дня → заново, без активности 2 дня → 0', async () => {
      const o = await overview(token);
      const yesterday = addDays(o.today, -1);
      await db.query(
        `INSERT INTO user_stats (user_id, current_streak, best_streak, last_active_day)
         VALUES ($1, 6, 6, $2)`,
        [userId, yesterday],
      );
      // Вчерашняя серия ещё жива, но сегодня занятий не было
      let ov = await overview(token);
      expect(ov.streak).toEqual({ current: 6, best: 6, activeToday: false });
      expect(ov.recommendations.map((r) => r.kind)).toContain('streak');

      await giveUp(token, await nextPuzzle(token)); // неудача тоже активность
      ov = await overview(token);
      expect(ov.streak).toEqual({ current: 7, best: 7, activeToday: true });
      expect(
        ov.achievements.find((a) => a.code === 'streak_7')?.unlockedAt,
      ).not.toBeNull();

      // Повторная активность в тот же день серию не увеличивает
      await giveUp(token, await nextPuzzle(token));
      expect((await overview(token)).streak.current).toBe(7);

      await db.query(
        'UPDATE user_stats SET last_active_day = $2 WHERE user_id = $1',
        [userId, addDays(o.today, -3)],
      );
      expect((await overview(token)).streak.current).toBe(0);
      await solve(token, await nextPuzzle(token));
      ov = await overview(token);
      expect(ov.streak).toMatchObject({ current: 1, best: 7 });
    });
  });

  describe('повтор ошибок', () => {
    it('проваленная задача попадает в очередь и повторяется по интервалам', async () => {
      const s = await nextPuzzle(token);
      await giveUp(token, s);
      let q = await queue(token);
      expect(q.due).toBe(1);
      expect(q.items[0]).toMatchObject({
        kind: 'puzzle',
        puzzle: { puzzleId: s.puzzle.id },
      });
      // Чужая очередь пуста
      expect((await queue(token2)).due).toBe(0);
      await http()
        .post(`/api/puzzles/review/${s.puzzle.id}/start`)
        .set(as(token2))
        .expect(404);

      // Через шаги урока или партии задачу не ответить
      await http()
        .post(`/api/reviews/${q.items[0].id}/answer`)
        .set(as(token))
        .send({ uci: 'e2e4' })
        .expect(400);

      const review = (
        await http()
          .post(`/api/puzzles/review/${s.puzzle.id}/start`)
          .set(as(token))
          .expect(200)
      ).body as Started;
      expect(review.rated).toBe(false);
      await solve(token, review);

      q = await queue(token);
      expect(q.due).toBe(0);
      expect(q.active).toBe(1);
      const [item] = await db.query<
        { reps: number; interval_days: number; due_in: number }[]
      >(
        `SELECT reps, interval_days, extract(epoch FROM due_at - now()) / 86400 AS due_in
           FROM review_items WHERE user_id = $1`,
        [userId],
      );
      expect(item.reps).toBe(1);
      expect(item.interval_days).toBe(1);
      expect(Number(item.due_in)).toBeGreaterThan(0.99);

      // Ещё рано
      await http()
        .post(`/api/puzzles/review/${s.puzzle.id}/start`)
        .set(as(token))
        .expect(409);

      // Наступил срок, но снова ошибка — лапс и повтор через 10 минут
      await db.query(
        `UPDATE review_items SET due_at = now() - interval '1 minute' WHERE user_id = $1`,
        [userId],
      );
      const again = (
        await http()
          .post(`/api/puzzles/review/${s.puzzle.id}/start`)
          .set(as(token))
          .expect(200)
      ).body as Started;
      await giveUp(token, again);
      const [lapsed] = await db.query<{ reps: number; lapses: number }[]>(
        'SELECT reps, lapses FROM review_items WHERE user_id = $1',
        [userId],
      );
      expect(lapsed).toEqual({ reps: 0, lapses: 1 });
      // Повтор засчитан как активность
      const [{ reviews }] = await db.query<{ reviews: number }[]>(
        'SELECT sum(reviews)::int AS reviews FROM user_activity_days WHERE user_id = $1',
        [userId],
      );
      expect(reviews).toBe(2);

      // Удаление карточки
      await http()
        .delete(`/api/reviews/${(await itemIds())[0]}`)
        .set(as(token2))
        .expect(404);
      await http()
        .delete(`/api/reviews/${(await itemIds())[0]}`)
        .set(as(token))
        .expect(204);
      expect((await queue(token)).active).toBe(0);
    });

    async function itemIds(): Promise<string[]> {
      const rows = await db.query<{ id: string }[]>(
        'SELECT id FROM review_items WHERE user_id = $1',
        [userId],
      );
      return rows.map((r) => r.id);
    }

    it('ошибки урока: в очередь попадает копия шага, ответ проверяет сервер', async () => {
      await seedLessons(
        db,
        JSON.parse(readFileSync(LESSONS, 'utf8')) as Parameters<
          typeof seedLessons
        >[1],
      );
      const first = (await http().get('/api/learn').set(as(token)).expect(200))
        .body as {
        levels: { courses: { lessons: { slug: string }[] }[] }[];
      };
      const slug = first.levels[0].courses[0].lessons[0].slug;
      const lesson = (
        await http()
          .get(`/api/learn/lessons/${slug}`)
          .set(as(token))
          .expect(200)
      ).body as { steps: { type: string }[] };
      // Отвечаем неверно на всё
      const res = await http()
        .post(`/api/learn/lessons/${slug}/complete`)
        .set(as(token))
        .send({ answers: lesson.steps.map(() => null) })
        .expect(200);
      const graded = res.body as {
        passed: boolean;
        perStep: (boolean | null)[];
      };
      expect(graded.passed).toBe(false);
      const reviewable = lesson.steps.filter((s) =>
        ['findMove', 'choice', 'clickSquares', 'placePiece'].includes(s.type),
      ).length;
      expect(reviewable).toBeGreaterThan(0);

      const q = await queue(token);
      const lessonItems = q.items.filter((i) => i.kind === 'lesson_step');
      expect(lessonItems).toHaveLength(reviewable);
      expect(lessonItems[0].lessonStep?.lessonSlug).toBe(slug);

      // Найдём шаг «выбор» или «клик по полям» и ответим верно по копии с сервера
      const [row] = await db.query<
        { id: string; payload: { step: Record<string, unknown> } }[]
      >(
        `SELECT id, payload FROM review_items WHERE user_id = $1 AND kind = 'lesson_step'
          ORDER BY ref LIMIT 1`,
        [userId],
      );
      const step = row.payload.step;
      const answer =
        step.type === 'choice'
          ? { option: step.correct }
          : step.type === 'clickSquares'
            ? { squares: step.squares }
            : step.type === 'placePiece'
              ? { square: (step.squares as string[])[0] }
              : {
                  moves: (step.solution as string[]).filter(
                    (_, i) => i % 2 === 0,
                  ),
                };
      const wrong = await http()
        .post(`/api/reviews/${row.id}/answer`)
        .set(as(token))
        .send({ answer: null })
        .expect(200);
      expect((wrong.body as { correct: boolean }).correct).toBe(false);
      // После ошибки карточка уходит на 10 минут
      await http()
        .post(`/api/reviews/${row.id}/answer`)
        .set(as(token))
        .send({ answer })
        .expect(409);
      await db.query(`UPDATE review_items SET due_at = now() WHERE id = $1`, [
        row.id,
      ]);
      const ok = await http()
        .post(`/api/reviews/${row.id}/answer`)
        .set(as(token))
        .send({ answer })
        .expect(200);
      expect(ok.body).toMatchObject({
        correct: true,
        status: 'active',
        intervalDays: 1,
      });

      // Чужую карточку не ответить
      await db.query(`UPDATE review_items SET due_at = now() WHERE id = $1`, [
        row.id,
      ]);
      await http()
        .post(`/api/reviews/${row.id}/answer`)
        .set(as(token2))
        .send({ answer })
        .expect(404);
    });

    it('зевки из разобранной партии', async () => {
      const g = (
        await http()
          .post('/api/games')
          .set(as(token))
          .send({ engineLevel: 3, userColor: 'w' })
          .expect(201)
      ).body as { id: string };
      // Детский мат белым: f3 и g4 — зевки
      await http()
        .put(`/api/games/${g.id}/moves`)
        .set(as(token))
        .send({ moves: ['f2f3', 'e7e5', 'g2g4', 'd8h4'] })
        .expect(200);
      const review = {
        depth: 10,
        accuracyWhite: 20,
        accuracyBlack: 100,
        classes: ['inaccuracy', 'best', 'blunder', 'best'],
        evals: [-40, -30, -10000, -10000],
      };
      // Неверная длина и неверный ход
      await http()
        .put(`/api/games/${g.id}/review`)
        .set(as(token))
        .send({ ...review, bestMoves: ['e2e4'] })
        .expect(400);
      await http()
        .put(`/api/games/${g.id}/review`)
        .set(as(token))
        .send({ ...review, bestMoves: ['e2e4', null, 'zz', null] })
        .expect(400);
      await http()
        .put(`/api/games/${g.id}/review`)
        .set(as(token))
        .send({ ...review, bestMoves: ['e2e4', 'd8h4', 'd2d4', null] })
        .expect(200);

      let q = await queue(token);
      const items = q.items.filter((i) => i.kind === 'game_move');
      // В повтор — только зевок пользователя (неточность f3 и ходы соперника — нет)
      expect(items).toHaveLength(1);
      expect(items[0].gameMove).toMatchObject({
        gameId: g.id,
        ply: 3,
        played: 'g2g4',
      });
      expect(items[0].gameMove).not.toHaveProperty('best');

      // Повторный разбор не создаёт дубликатов и не сбрасывает карточку
      await http()
        .put(`/api/games/${g.id}/review`)
        .set(as(token))
        .send({ ...review, bestMoves: ['e2e4', 'd8h4', 'd2d4', null] })
        .expect(200);
      q = await queue(token);
      expect(q.items.filter((i) => i.kind === 'game_move')).toHaveLength(1);

      const id = items[0].id;
      await http()
        .post(`/api/reviews/${id}/answer`)
        .set(as(token))
        .send({ uci: 'a1a8' })
        .expect(400); // невозможный ход
      const wrong = await http()
        .post(`/api/reviews/${id}/answer`)
        .set(as(token))
        .send({ uci: 'h2h3' })
        .expect(200);
      expect(wrong.body).toMatchObject({
        correct: false,
        best: 'd2d4',
        bestSan: 'd4',
      });

      await db.query(`UPDATE review_items SET due_at = now() WHERE id = $1`, [
        id,
      ]);
      const ok = await http()
        .post(`/api/reviews/${id}/answer`)
        .set(as(token))
        .send({ uci: 'd2d4' })
        .expect(200);
      expect((ok.body as { correct: boolean }).correct).toBe(true);

      // Ход, признанный движком на клиенте равноценным
      await db.query(`UPDATE review_items SET due_at = now() WHERE id = $1`, [
        id,
      ]);
      const alt = await http()
        .post(`/api/reviews/${id}/answer`)
        .set(as(token))
        .send({ uci: 'e2e4', engineOk: true })
        .expect(200);
      expect(alt.body).toMatchObject({ correct: true, intervalDays: 3 });

      // Аналитика по стадиям видит зевок в дебюте
      const o = await overview(token);
      expect(o.phases.find((p) => p.phase === 'opening')?.blunders).toBe(1);
      expect(o.games).toMatchObject({ finished: 1, wins: 0, losses: 1 });
    });
  });

  describe('избранное и коллекции', () => {
    it('добавление, проверка, коллекции, чужие объекты', async () => {
      const [{ id: puzzleId }] = await db.query<{ id: string }[]>(
        'SELECT id FROM puzzles ORDER BY id LIMIT 1',
      );
      const fav = await http()
        .post('/api/favorites')
        .set(as(token))
        .send({ kind: 'puzzle', refId: puzzleId })
        .expect(201);
      const favId = (fav.body as { id: string }).id;
      // Повторно — та же запись
      const again = await http()
        .post('/api/favorites')
        .set(as(token))
        .send({ kind: 'puzzle', refId: puzzleId })
        .expect(201);
      expect((again.body as { id: string }).id).toBe(favId);

      await http()
        .post('/api/favorites')
        .set(as(token))
        .send({ kind: 'puzzle', refId: 'nope404' })
        .expect(404);
      await http()
        .post('/api/favorites')
        .set(as(token))
        .send({ kind: 'video', refId: puzzleId })
        .expect(400);

      // Чужая партия
      const g2 = (
        await http()
          .post('/api/games')
          .set(as(token2))
          .send({ engineLevel: 1, userColor: 'w' })
          .expect(201)
      ).body as { id: string };
      await http()
        .post('/api/favorites')
        .set(as(token))
        .send({ kind: 'game', refId: g2.id })
        .expect(404);

      // Своя позиция
      const pos = (
        await http()
          .post('/api/positions')
          .set(as(token))
          .send({
            fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1',
            title: 'Мат по 8-й',
          })
          .expect(201)
      ).body as { id: string };
      const posFav = (
        await http()
          .post('/api/favorites')
          .set(as(token))
          .send({ kind: 'position', refId: pos.id })
          .expect(201)
      ).body as { id: string; data: { title: string } };
      expect(posFav.data.title).toBe('Мат по 8-й');

      const check = await http()
        .get(`/api/favorites/check?kind=puzzle&ids=${puzzleId},other1`)
        .set(as(token))
        .expect(200);
      expect(check.body).toEqual([puzzleId]);

      const coll = (
        await http()
          .post('/api/collections')
          .set(as(token))
          .send({ name: '  Маты  ' })
          .expect(201)
      ).body as { id: string; name: string };
      expect(coll.name).toBe('Маты');
      await http()
        .post('/api/collections')
        .set(as(token))
        .send({ name: '' })
        .expect(400);
      await http()
        .put(`/api/collections/${coll.id}/items/${favId}`)
        .set(as(token))
        .expect(204);
      await http()
        .put(`/api/collections/${coll.id}/items/${favId}`)
        .set(as(token))
        .expect(204); // повторно — без ошибки
      // Чужая коллекция / чужое избранное
      await http()
        .put(`/api/collections/${coll.id}/items/${favId}`)
        .set(as(token2))
        .expect(404);

      const list = (
        await http()
          .get(`/api/favorites?collectionId=${coll.id}`)
          .set(as(token))
          .expect(200)
      ).body as {
        total: number;
        items: {
          kind: string;
          collectionIds: string[];
          data: { fen: string };
        }[];
      };
      expect(list.total).toBe(1);
      expect(list.items[0]).toMatchObject({
        kind: 'puzzle',
        collectionIds: [coll.id],
      });
      expect(list.items[0].data.fen).toBeTruthy();

      const all = (
        await http().get('/api/favorites').set(as(token)).expect(200)
      ).body as { total: number };
      expect(all.total).toBe(2);
      const onlyPos = (
        await http()
          .get('/api/favorites?kind=position')
          .set(as(token))
          .expect(200)
      ).body as { total: number };
      expect(onlyPos.total).toBe(1);

      const colls = (
        await http().get('/api/collections').set(as(token)).expect(200)
      ).body as { id: string; count: number }[];
      expect(colls).toEqual([
        expect.objectContaining({ id: coll.id, count: 1 }),
      ]);
      expect(
        (await http().get('/api/collections').set(as(token2)).expect(200)).body,
      ).toEqual([]);

      await http()
        .patch(`/api/collections/${coll.id}`)
        .set(as(token))
        .send({ name: 'Красивые маты' })
        .expect(200);

      // Удалённая позиция пропадает из избранного
      await http()
        .delete(`/api/positions/${pos.id}`)
        .set(as(token))
        .expect(204);
      const afterDelete = (
        await http().get('/api/favorites').set(as(token)).expect(200)
      ).body as { total: number };
      expect(afterDelete.total).toBe(1);

      await http()
        .delete(`/api/favorites/puzzle/${puzzleId}`)
        .set(as(token))
        .expect(204);
      expect(
        (
          (await http().get('/api/favorites').set(as(token)).expect(200))
            .body as { total: number }
        ).total,
      ).toBe(0);
      // Связь с коллекцией удалилась каскадом
      expect(
        (
          (await http().get('/api/collections').set(as(token)).expect(200))
            .body as { count: number }[]
        )[0].count,
      ).toBe(0);
      await http()
        .delete(`/api/collections/${coll.id}`)
        .set(as(token2))
        .expect(404);
      await http()
        .delete(`/api/collections/${coll.id}`)
        .set(as(token))
        .expect(204);
    });
  });

  describe('история', () => {
    it('задачи с фильтрами и партии по исходу', async () => {
      await solve(token, await nextPuzzle(token));
      await giveUp(token, await nextPuzzle(token));
      await solve(token, await nextPuzzle(token));

      const all = (
        await http().get('/api/history/puzzles').set(as(token)).expect(200)
      ).body as {
        total: number;
        items: { status: string; fen: string; ratingDelta: number | null }[];
      };
      expect(all.total).toBe(3);
      expect(all.items[0].fen).toMatch(/ [wb] /);
      expect(all.items.every((i) => i.ratingDelta !== null)).toBe(true);
      const failed = (
        await http()
          .get('/api/history/puzzles?status=failed')
          .set(as(token))
          .expect(200)
      ).body as { total: number };
      expect(failed.total).toBe(1);
      const page = (
        await http()
          .get('/api/history/puzzles?limit=2&offset=2')
          .set(as(token))
          .expect(200)
      ).body as { total: number; items: unknown[] };
      expect(page).toMatchObject({ total: 3 });
      expect(page.items).toHaveLength(1);
      await http()
        .get('/api/history/puzzles?status=bad')
        .set(as(token))
        .expect(400);
      expect(
        (
          (await http().get('/api/history/puzzles').set(as(token2)).expect(200))
            .body as { total: number }
        ).total,
      ).toBe(0);

      // Партии: поражение и незаконченная
      const mk = async () =>
        (
          (
            await http()
              .post('/api/games')
              .set(as(token))
              .send({ engineLevel: 2, userColor: 'w' })
              .expect(201)
          ).body as { id: string }
        ).id;
      const lost = await mk();
      await http()
        .put(`/api/games/${lost}/moves`)
        .set(as(token))
        .send({ moves: ['f2f3', 'e7e5', 'g2g4', 'd8h4'] })
        .expect(200);
      await mk();
      const losses = (
        await http().get('/api/games?outcome=loss').set(as(token)).expect(200)
      ).body as { total: number; items: { id: string }[] };
      expect(losses.total).toBe(1);
      expect(losses.items[0].id).toBe(lost);
      expect(
        (
          (
            await http()
              .get('/api/games?outcome=win')
              .set(as(token))
              .expect(200)
          ).body as { total: number }
        ).total,
      ).toBe(0);
      expect(
        (
          (
            await http()
              .get('/api/games?status=active')
              .set(as(token))
              .expect(200)
          ).body as { total: number }
        ).total,
      ).toBe(1);
      expect(
        (
          (
            await http()
              .get('/api/games?reviewed=false')
              .set(as(token))
              .expect(200)
          ).body as { total: number }
        ).total,
      ).toBe(2);
      await http().get('/api/games?outcome=maybe').set(as(token)).expect(400);
    });
  });

  describe('тест уровня', () => {
    it('новый пользователь не прошёл онбординг; выбор «новичок» открывает с нуля', async () => {
      const st = (
        await http().get('/api/onboarding').set(as(token)).expect(200)
      ).body as { onboarded: boolean; placementLevel: number | null };
      expect(st).toMatchObject({ onboarded: false, placementLevel: null });
      const chosen = (
        await http()
          .post('/api/onboarding/choose')
          .set(as(token))
          .send({ path: 'beginner' })
          .expect(200)
      ).body as { onboarded: boolean; placementLevel: number };
      expect(chosen).toMatchObject({ onboarded: true, placementLevel: 0 });
      await http()
        .post('/api/onboarding/choose')
        .set(as(token))
        .send({ path: 'guru' })
        .expect(400);
      await http()
        .post('/api/onboarding/placement/next')
        .set(as(token))
        .expect(409);
    });

    it('8 задач: подсказка запрещена, брошенная задача — неудача, итог открывает уровни', async () => {
      await seedLessons(
        db,
        JSON.parse(readFileSync(LESSONS, 'utf8')) as Parameters<
          typeof seedLessons
        >[1],
      );
      type NextRes =
        | { done: false; step: number; total: number; started: Started }
        | {
            done: true;
            result: {
              estimate: number;
              level: number;
              solved: number;
              total: number;
            };
          };
      let res = (
        await http()
          .post('/api/onboarding/placement/start')
          .set(as(token))
          .expect(200)
      ).body as NextRes;
      expect(res).toMatchObject({ done: false, step: 1, total: 8 });
      if (res.done) throw new Error('unexpected');
      expect(res.started.rated).toBe(false);
      await http()
        .post(`/api/puzzles/attempts/${res.started.attemptId}/hint`)
        .set(as(token))
        .expect(400);

      // Задача 1 брошена: next засчитывает её как неудачу
      res = (
        await http()
          .post('/api/onboarding/placement/next')
          .set(as(token))
          .expect(200)
      ).body as NextRes;
      expect(res).toMatchObject({ done: false, step: 2 });

      const seen = new Set<string>();
      while (!res.done) {
        expect(seen.has(res.started.puzzle.id)).toBe(false);
        seen.add(res.started.puzzle.id);
        await solve(token, res.started);
        res = (
          await http()
            .post('/api/onboarding/placement/next')
            .set(as(token))
            .expect(200)
        ).body as NextRes;
      }
      // 1 ошибка, 7 решено: 1200 −400 +300 +250 +200 +150 +120 +100 +80 = 2000
      expect(res.result).toMatchObject({
        estimate: 2000,
        level: 5,
        solved: 7,
        total: 8,
      });

      const st = (
        await http().get('/api/onboarding').set(as(token)).expect(200)
      ).body as {
        onboarded: boolean;
        placementLevel: number;
        test: { status: string };
      };
      expect(st).toMatchObject({
        onboarded: true,
        placementLevel: 5,
        test: { status: 'finished' },
      });
      const [{ rating }] = await db.query<{ rating: number }[]>(
        'SELECT rating FROM user_puzzle_ratings WHERE user_id = $1',
        [userId],
      );
      expect(Math.round(rating)).toBe(2000);
      // Тест не попадает в повтор ошибок
      expect((await queue(token)).active).toBe(0);

      // Уровни ниже 5 (весь стартовый контент 0–1) открыты без замков
      const map = (await http().get('/api/learn').set(as(token)).expect(200))
        .body as {
        levels: { courses: { lessons: { status: string }[] }[] }[];
      };
      const statuses = map.levels.flatMap((l) =>
        l.courses.flatMap((c) => c.lessons.map((x) => x.status)),
      );
      expect(statuses.length).toBeGreaterThan(10);
      expect(statuses.every((s) => s === 'available')).toBe(true);

      // Уроков уровня 5 нет — следующим предлагается первый непройденный из открытых
      expect((await overview(token)).lessons.next).not.toBeNull();

      // Без онбординга у второго ученика — по порядку
      const map2 = (await http().get('/api/learn').set(as(token2)).expect(200))
        .body as typeof map;
      const st2 = map2.levels.flatMap((l) =>
        l.courses.flatMap((c) => c.lessons.map((x) => x.status)),
      );
      expect(st2[0]).toBe('available');
      expect(st2[1]).toBe('locked');
    });

    it('«знаю правила» открывает уровень 1 и оставляет нулевой доступным', async () => {
      await seedLessons(
        db,
        JSON.parse(readFileSync(LESSONS, 'utf8')) as Parameters<
          typeof seedLessons
        >[1],
      );
      await http()
        .post('/api/onboarding/choose')
        .set(as(token))
        .send({ path: 'knows_rules' })
        .expect(200);
      const map = (await http().get('/api/learn').set(as(token)).expect(200))
        .body as {
        levels: {
          level: number;
          courses: { lessons: { status: string }[] }[];
        }[];
      };
      const lvl = (n: number) =>
        map.levels
          .find((l) => l.level === n)!
          .courses.flatMap((c) => c.lessons.map((x) => x.status));
      expect(lvl(0).every((s) => s === 'available')).toBe(true);
      expect(lvl(1)[0]).toBe('available');
      expect(lvl(1)[1]).toBe('locked');
      const o = await overview(token);
      // Следующий урок — с выбранного уровня
      expect(o.lessons.next).not.toBeNull();
      const [{ level }] = await db.query<{ level: number }[]>(
        'SELECT c.level FROM lessons l JOIN courses c ON c.id = l.course_id WHERE l.slug = $1',
        [o.lessons.next!.slug],
      );
      expect(level).toBe(1);
    });
  });

  describe('аналитика', () => {
    it('карта навыков, рекомендации, гостю — 401', async () => {
      await http().get('/api/progress/overview').expect(401);
      await giveUp(token, await nextPuzzle(token));
      const o = await overview(token);
      expect(o.skills.length).toBeGreaterThanOrEqual(6);
      expect(o.skills.some((s) => s.attempts > 0)).toBe(true);
      expect(o.recommendations[0]).toMatchObject({
        kind: 'review',
        href: '/review',
      });
      expect(o.recommendations.map((r) => r.kind)).toContain('play');
      expect(o.level.level).toBe(1);
    });
  });
});

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
