import { INestApplication } from '@nestjs/common';
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { zstdCompressSync } from 'node:zlib';
import { Chess } from 'chess.js';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import {
  importPuzzles,
  openPuzzleFile,
} from '../src/puzzles/import/puzzle-import';
import { createTestApp, resetDb } from './utils';

interface Started {
  attemptId: string;
  rated: boolean;
  userRating: number;
  puzzle: {
    id: string;
    fen: string;
    setupMove: string;
    themes: string[];
    solutionLength: number;
  };
}
interface MoveRes {
  result: 'correct' | 'wrong';
  reply: string | null;
  solved: boolean;
  solution: string[] | null;
  rating: { before: number; after: number } | null;
  nextPly: number;
}

const SEED = join(__dirname, '..', 'seed', 'puzzles-seed.csv');
/** Две возможные матующие ладьи: засчитаться должна любая */
const ALT_MATE =
  'altMate,6k1/2p2ppp/8/8/8/8/5PPP/RR4K1 b - - 0 1,c7c6 a1a8,700,75,95,0,mate mateIn1 oneMove backRankMate,,';

const opts = {
  minPopularity: -100,
  minPlays: 0,
  limit: null,
  source: 'seed' as const,
  batchSize: 4,
  dryRun: false,
};

describe('Puzzles (e2e)', () => {
  let app: INestApplication<App>;
  let db: DataSource;
  let token: string;
  let token2: string;

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(DataSource);
  });
  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const as = (t: string) => ({ Authorization: `Bearer ${t}` });
  async function signup(email: string) {
    const res = await http()
      .post('/api/auth/register')
      .send({ email, password: 'Shahmat2026', displayName: 'Решатель' })
      .expect(201);
    return (res.body as { accessToken: string }).accessToken;
  }
  async function solution(id: string): Promise<string[]> {
    const [row] = await db.query<{ moves: string[] }[]>(
      'SELECT moves FROM puzzles WHERE id = $1',
      [id],
    );
    return row.moves;
  }
  const next = (t: string, body: object = { mode: 'rated' }) =>
    http().post('/api/puzzles/next').set(as(t)).send(body);
  const move = (t: string, attemptId: string, ply: number, uci: string) =>
    http()
      .post(`/api/puzzles/attempts/${attemptId}/move`)
      .set(as(t))
      .send({ ply, uci });

  /** Решить задачу правильно, проверяя ответы соперника */
  async function solve(t: string, s: Started): Promise<MoveRes> {
    const moves = await solution(s.puzzle.id);
    let ply = 1;
    let last: MoveRes | null = null;
    while (ply < moves.length) {
      const res = await move(t, s.attemptId, ply, moves[ply]).expect(200);
      last = res.body as MoveRes;
      expect(last.result).toBe('correct');
      if (last.solved) break;
      expect(last.reply).toBe(moves[ply + 1]);
      ply = last.nextPly;
    }
    return last!;
  }

  beforeEach(async () => {
    await resetDb(app);
    await db.query('DELETE FROM daily_puzzles');
    await db.query('DELETE FROM puzzles');
    await importPuzzles(db, openPuzzleFile(SEED), opts);
    await importPuzzles(
      db,
      Readable.from([`PuzzleId,FEN\n${ALT_MATE}\n`]),
      opts,
    );
    token = await signup('p1@test.kg');
    token2 = await signup('p2@test.kg');
  });

  describe('импорт', () => {
    it('стартовый набор загружен, счётчики тем посчитаны', async () => {
      const [{ count }] = await db.query<{ count: string }[]>(
        'SELECT count(*) FROM puzzles',
      );
      expect(Number(count)).toBe(16);
      const res = await http()
        .get('/api/puzzles/themes')
        .set(as(token))
        .expect(200);
      const themes = res.body as { theme: string; count: number }[];
      expect(themes.find((t) => t.theme === 'mateIn1')?.count).toBe(7);
    });

    it('.zst, битые строки, дубликаты и фильтры', async () => {
      const lines = readFileSync(SEED, 'utf8').trim().split('\n');
      const body = [
        lines[0],
        lines[1].replace('seed01', 'zst1'),
        lines[2].replace('seed02', 'zst2').replace(',95,0,', ',10,0,'), // низкая популярность
        lines[3]
          .replace('seed03', 'zst3')
          .replace(/,[a-h][1-8][a-h][1-8] /, ',e2e5 '), // нелегальный ход
        lines[1].replace('seed01', 'zst1'), // дубликат
        'мусор,мусор',
      ].join('\n');
      const file = join(__dirname, 'tmp-puzzles.csv.zst');
      writeFileSync(file, zstdCompressSync(Buffer.from(body)));
      try {
        const stats = await importPuzzles(db, openPuzzleFile(file), {
          ...opts,
          minPopularity: 50,
        });
        expect(stats).toEqual({
          read: 5,
          imported: 2,
          skippedInvalid: 2,
          skippedFiltered: 1,
        });
        const ids = await db.query<{ id: string }[]>(
          "SELECT id FROM puzzles WHERE id LIKE 'zst%'",
        );
        expect(ids.map((r) => r.id)).toEqual(['zst1']);
      } finally {
        unlinkSync(file);
      }
    });
  });

  describe('решение', () => {
    it('выдача без решения; правильное решение повышает рейтинг', async () => {
      const res = await next(token).expect(200);
      const s = res.body as Started;
      expect(s.rated).toBe(true);
      expect(s.userRating).toBe(1500);
      expect(JSON.stringify(s)).not.toContain('"moves"');
      const moves = await solution(s.puzzle.id);
      expect(s.puzzle.setupMove).toBe(moves[0]);
      expect(s.puzzle.solutionLength).toBe(moves.length / 2);

      const done = await solve(token, s);
      expect(done.solved).toBe(true);
      expect(done.rating!.after).toBeGreaterThan(done.rating!.before);
      // после решения ходы не принимаются
      await move(token, s.attemptId, done.nextPly, 'a2a3').expect(409);
    });

    it('ошибка: задача провалена, показано решение, рейтинг падает', async () => {
      const s = (await next(token).expect(200)).body as Started;
      const moves = await solution(s.puzzle.id);
      const chess = new Chess(s.puzzle.fen);
      chess.move({ from: moves[0].slice(0, 2), to: moves[0].slice(2, 4) });
      const wrong = chess
        .moves({ verbose: true })
        .map((m) => m.from + m.to + (m.promotion ?? ''))
        .find((u) => {
          if (u === moves[1]) return false;
          const c = new Chess(chess.fen());
          c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
          return !c.isCheckmate();
        })!;
      const res = await move(token, s.attemptId, 1, wrong).expect(200);
      const body = res.body as MoveRes;
      expect(body).toMatchObject({ result: 'wrong', solved: false });
      expect(body.solution).toEqual(moves.slice(1));
      expect(body.rating!.after).toBeLessThan(body.rating!.before);
      await move(token, s.attemptId, 1, moves[1]).expect(409);
    });

    it('нелегальный ход — 400, попытка не сгорает; рассинхрон ply — 409', async () => {
      const s = (await next(token).expect(200)).body as Started;
      const moves = await solution(s.puzzle.id);
      await move(token, s.attemptId, 1, 'a1a1').expect(400);
      const res = await move(token, s.attemptId, 3, moves[1]).expect(409);
      expect(res.body).toMatchObject({
        message: 'ATTEMPT_OUT_OF_SYNC',
        expectedPly: 1,
      });
      await move(token, s.attemptId, 1, moves[1]).expect(200);
    });

    it('любой матующий ход засчитывается', async () => {
      // подбор случайный — перебираем задачи темы, пока не встретим altMate
      let s: Started | null = null;
      for (let i = 0; i < 5 && !s; i++) {
        const got = (
          await next(token, { mode: 'theme', themes: ['backRankMate'] }).expect(
            200,
          )
        ).body as Started;
        if (got.puzzle.id === 'altMate') s = got;
        else
          await http()
            .post(`/api/puzzles/attempts/${got.attemptId}/give-up`)
            .set(as(token))
            .expect(200);
      }
      expect(s).not.toBeNull();
      // в базе решение Ra8#, но Rb8# — тоже мат
      const res = await move(token, s!.attemptId, 1, 'b1b8').expect(200);
      expect(res.body).toMatchObject({ result: 'correct', solved: true });
    });

    it('подсказка: поле фигуры, попытка становится нерейтинговой', async () => {
      const s = (await next(token).expect(200)).body as Started;
      const moves = await solution(s.puzzle.id);
      const hint = await http()
        .post(`/api/puzzles/attempts/${s.attemptId}/hint`)
        .set(as(token))
        .expect(200);
      expect(hint.body).toEqual({ square: moves[1].slice(0, 2), rated: false });
      const done = await solve(token, s);
      expect(done.solved).toBe(true);
      expect(done.rating).toBeNull();
    });

    it('сдаться = неудача, рейтинг падает', async () => {
      const s = (await next(token).expect(200)).body as Started;
      const res = await http()
        .post(`/api/puzzles/attempts/${s.attemptId}/give-up`)
        .set(as(token))
        .expect(200);
      expect(res.body).toMatchObject({ result: 'wrong' });
      expect((res.body as MoveRes).rating!.after).toBeLessThan(1500);
    });

    it('чужая попытка — 404', async () => {
      const s = (await next(token).expect(200)).body as Started;
      await move(token2, s.attemptId, 1, 'a2a3').expect(404);
      await http()
        .post(`/api/puzzles/attempts/${s.attemptId}/hint`)
        .set(as(token2))
        .expect(404);
    });
  });

  describe('подбор', () => {
    it('по темам: только задачи с темой; без тем — 400', async () => {
      for (let i = 0; i < 3; i++) {
        const s = (
          await next(token, { mode: 'theme', themes: ['mateIn2'] }).expect(200)
        ).body as Started;
        expect(s.puzzle.themes).toContain('mateIn2');
        await http()
          .post(`/api/puzzles/attempts/${s.attemptId}/give-up`)
          .set(as(token))
          .expect(200);
      }
      await next(token, { mode: 'theme' }).expect(400);
      await next(token, { mode: 'theme', themes: ['<script>'] }).expect(400);
    });

    it('новые задачи не повторяются, пока есть нерешённые', async () => {
      const seen = new Set<string>();
      for (let i = 0; i < 16; i++) {
        const s = (await next(token).expect(200)).body as Started;
        expect(s.rated).toBe(true);
        seen.add(s.puzzle.id);
        await http()
          .post(`/api/puzzles/attempts/${s.attemptId}/give-up`)
          .set(as(token))
          .expect(200);
      }
      expect(seen.size).toBe(16);
      // все встречались — повтор без рейтинга
      const again = (await next(token).expect(200)).body as Started;
      expect(again.rated).toBe(false);
    });
  });

  describe('задача дня и статистика', () => {
    it('одна задача на всех; статус меняется после решения', async () => {
      const d1 = await http()
        .get('/api/puzzles/daily')
        .set(as(token))
        .expect(200);
      const d2 = await http()
        .get('/api/puzzles/daily')
        .set(as(token2))
        .expect(200);
      expect((d1.body as { puzzle: { id: string } }).puzzle.id).toBe(
        (d2.body as { puzzle: { id: string } }).puzzle.id,
      );
      expect((d1.body as { status: string }).status).toBe('new');
      const s = (
        await http().post('/api/puzzles/daily/start').set(as(token)).expect(200)
      ).body as Started;
      await solve(token, s);
      const after = await http()
        .get('/api/puzzles/daily')
        .set(as(token))
        .expect(200);
      expect((after.body as { status: string }).status).toBe('solved');
    });

    it('статистика по темам и история рейтинга', async () => {
      const s1 = (await next(token).expect(200)).body as Started;
      await solve(token, s1);
      const s2 = (await next(token).expect(200)).body as Started;
      await http()
        .post(`/api/puzzles/attempts/${s2.attemptId}/give-up`)
        .set(as(token))
        .expect(200);
      const res = await http()
        .get('/api/puzzles/me')
        .set(as(token))
        .expect(200);
      const st = res.body as {
        attempts: number;
        solved: number;
        ratedCount: number;
        history: number[];
        recent: { status: string; ratingDelta: number | null }[];
        byTheme: { theme: string; attempts: number; solved: number }[];
      };
      expect(st).toMatchObject({ attempts: 2, solved: 1, ratedCount: 2 });
      expect(st.history).toHaveLength(2);
      expect(st.recent.map((r) => r.status)).toEqual(['failed', 'solved']);
      expect(st.recent[0].ratingDelta).toBeLessThan(0);
      expect(st.byTheme.length).toBeGreaterThan(0);
    });

    it('нужна авторизация', async () => {
      await http()
        .post('/api/puzzles/next')
        .send({ mode: 'rated' })
        .expect(401);
      await http().get('/api/puzzles/me').expect(401);
    });
  });
});
