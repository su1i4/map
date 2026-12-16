import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { createTestApp, resetDb } from './utils';

interface GameBody {
  id: string;
  moves: string[];
  pgn: string;
  result: string;
  termination: string | null;
  status: string;
  initialFen: string;
  review: unknown;
}
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('Games & positions (e2e)', () => {
  let app: INestApplication<App>;
  let tokenA: string;
  let tokenB: string;

  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  async function signup(email: string): Promise<string> {
    const res = await http()
      .post('/api/auth/register')
      .send({ email, password: 'Shahmat2026', displayName: 'Игрок' })
      .expect(201);
    return (res.body as { accessToken: string }).accessToken;
  }
  const as = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function newGame(
    token = tokenA,
    body: object = { engineLevel: 3, userColor: 'w' },
  ) {
    const res = await http()
      .post('/api/games')
      .set(as(token))
      .send(body)
      .expect(201);
    return res.body as GameBody;
  }

  beforeEach(async () => {
    await resetDb(app);
    tokenA = await signup('a@test.kg');
    tokenB = await signup('b@test.kg');
  });

  describe('games', () => {
    it('нужна авторизация', async () => {
      await http().get('/api/games').expect(401);
      await http()
        .post('/api/games')
        .send({ engineLevel: 1, userColor: 'w' })
        .expect(401);
    });

    it('создание со стартовой позиции', async () => {
      const g = await newGame();
      expect(g).toMatchObject({
        initialFen: START,
        moves: [],
        result: '*',
        status: 'active',
        review: null,
      });
      expect(g.pgn).toContain('[Result "*"]');
    });

    it('создание с позиции: FEN нормализуется, в PGN есть SetUp/FEN', async () => {
      const fen = '4k3/8/8/8/8/8/8/4K2R   w K - 0 1';
      const g = await newGame(tokenA, {
        engineLevel: 5,
        userColor: 'b',
        initialFen: fen,
      });
      expect(g.initialFen).toBe('4k3/8/8/8/8/8/8/4K2R w K - 0 1');
      expect(g.pgn).toContain('[SetUp "1"]');
      expect(g.pgn).toContain('[FEN "4k3/8/8/8/8/8/8/4K2R w K - 0 1"]');
    });

    it('невозможные права на рокировку отбрасываются', async () => {
      const g = await newGame(tokenA, {
        engineLevel: 1,
        userColor: 'w',
        initialFen: '4k3/8/8/8/8/8/4P3/4K3 w KQkq - 0 1',
      });
      expect(g.initialFen).toBe('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1');
    });

    it.each([
      ['мусор', 'not a fen', 'INVALID_FEN'],
      ['нет короля', '8/8/8/8/8/8/8/4K3 w - - 0 1', 'INVALID_FEN'],
      ['под шахом не ходящий', '4k2R/8/8/8/8/8/8/4K3 w - - 0 1', 'INVALID_FEN'],
      ['уже мат', 'R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1', 'POSITION_IS_GAME_OVER'],
    ])('400 на позицию: %s', async (_name, fen, code) => {
      const res = await http()
        .post('/api/games')
        .set(as(tokenA))
        .send({ engineLevel: 1, userColor: 'w', initialFen: fen })
        .expect(400);
      expect((res.body as { message: string }).message).toBe(code);
    });

    it('400 на неверный уровень и цвет', async () => {
      for (const body of [
        { engineLevel: 0, userColor: 'w' },
        { engineLevel: 11, userColor: 'w' },
        { engineLevel: 3, userColor: 'x' },
      ]) {
        await http().post('/api/games').set(as(tokenA)).send(body).expect(400);
      }
    });

    it('ходы сохраняются, мат завершает партию', async () => {
      const g = await newGame();
      const res = await http()
        .put(`/api/games/${g.id}/moves`)
        .set(as(tokenA))
        .send({ moves: ['f2f3', 'e7e5', 'g2g4', 'd8h4'] })
        .expect(200);
      const body = res.body as GameBody;
      expect(body).toMatchObject({
        result: '0-1',
        termination: 'checkmate',
        status: 'finished',
      });
      expect(body.pgn).toContain('Qh4#');
      // после конца партии ходы не принимаются
      await http()
        .put(`/api/games/${g.id}/moves`)
        .set(as(tokenA))
        .send({ moves: ['f2f3'] })
        .expect(409);
    });

    it('откат хода (меньше ходов) разрешён, пока партия идёт', async () => {
      const g = await newGame();
      await http()
        .put(`/api/games/${g.id}/moves`)
        .set(as(tokenA))
        .send({ moves: ['e2e4', 'e7e5'] })
        .expect(200);
      const res = await http()
        .put(`/api/games/${g.id}/moves`)
        .set(as(tokenA))
        .send({ moves: ['e2e4'] })
        .expect(200);
      expect((res.body as GameBody).moves).toEqual(['e2e4']);
    });

    it('нелегальный ход → 400 с индексом', async () => {
      const g = await newGame();
      const res = await http()
        .put(`/api/games/${g.id}/moves`)
        .set(as(tokenA))
        .send({ moves: ['e2e4', 'e7e5', 'e1e3'] })
        .expect(400);
      expect(res.body).toMatchObject({ message: 'ILLEGAL_MOVE', moveIndex: 2 });
    });

    it('формат ходов проверяется', async () => {
      const g = await newGame();
      await http()
        .put(`/api/games/${g.id}/moves`)
        .set(as(tokenA))
        .send({ moves: ['Nf3'] })
        .expect(400);
      await http()
        .put(`/api/games/${g.id}/moves`)
        .set(as(tokenA))
        .send({ moves: 'e2e4' })
        .expect(400);
    });

    it('превращение пешки с матом', async () => {
      const g = await newGame(tokenA, {
        engineLevel: 1,
        userColor: 'w',
        initialFen: 'k7/2P5/1K6/8/8/8/8/8 w - - 0 1',
      });
      const res = await http()
        .put(`/api/games/${g.id}/moves`)
        .set(as(tokenA))
        .send({ moves: ['c7c8q'] })
        .expect(200);
      expect(res.body).toMatchObject({
        result: '1-0',
        termination: 'checkmate',
      });
      expect((res.body as GameBody).pgn).toContain('c8=Q#');
    });

    it('пат', async () => {
      const g = await newGame(tokenA, {
        engineLevel: 1,
        userColor: 'w',
        initialFen: 'k7/8/8/2Q5/8/8/8/K7 w - - 0 1',
      });
      const res = await http()
        .put(`/api/games/${g.id}/moves`)
        .set(as(tokenA))
        .send({ moves: ['c5b6'] })
        .expect(200);
      expect(res.body).toMatchObject({
        result: '1/2-1/2',
        termination: 'stalemate',
      });
    });

    it('троекратное повторение', async () => {
      const g = await newGame();
      const cycle = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
      const res = await http()
        .put(`/api/games/${g.id}/moves`)
        .set(as(tokenA))
        .send({ moves: [...cycle, ...cycle] })
        .expect(200);
      expect(res.body).toMatchObject({
        result: '1/2-1/2',
        termination: 'threefold',
      });
    });

    it('сдача', async () => {
      const g = await newGame(tokenA, { engineLevel: 2, userColor: 'b' });
      const res = await http()
        .post(`/api/games/${g.id}/resign`)
        .set(as(tokenA))
        .expect(200);
      expect(res.body).toMatchObject({
        result: '1-0',
        termination: 'resignation',
        status: 'finished',
      });
      await http()
        .post(`/api/games/${g.id}/resign`)
        .set(as(tokenA))
        .expect(409);
    });

    it('чужая партия = 404 на всё', async () => {
      const g = await newGame(tokenA);
      await http().get(`/api/games/${g.id}`).set(as(tokenB)).expect(404);
      await http()
        .put(`/api/games/${g.id}/moves`)
        .set(as(tokenB))
        .send({ moves: [] })
        .expect(404);
      await http()
        .post(`/api/games/${g.id}/resign`)
        .set(as(tokenB))
        .expect(404);
      await http().delete(`/api/games/${g.id}`).set(as(tokenB)).expect(404);
      await http().get(`/api/games/${g.id}`).set(as(tokenA)).expect(200);
    });

    it('кривой id → 400', async () => {
      await http().get('/api/games/123').set(as(tokenA)).expect(400);
    });

    it('разбор: только для законченной партии и правильной длины', async () => {
      const g = await newGame();
      const review = {
        depth: 12,
        accuracyWhite: 87.25,
        accuracyBlack: 40,
        classes: ['best', 'good'],
        evals: [30, 25],
      };
      await http()
        .put(`/api/games/${g.id}/moves`)
        .set(as(tokenA))
        .send({ moves: ['e2e4', 'e7e5'] })
        .expect(200);
      await http()
        .put(`/api/games/${g.id}/review`)
        .set(as(tokenA))
        .send(review)
        .expect(409);
      await http()
        .post(`/api/games/${g.id}/resign`)
        .set(as(tokenA))
        .expect(200);
      await http()
        .put(`/api/games/${g.id}/review`)
        .set(as(tokenA))
        .send({ ...review, classes: ['best'] })
        .expect(400);
      await http()
        .put(`/api/games/${g.id}/review`)
        .set(as(tokenA))
        .send({ ...review, classes: ['best', 'genius'] })
        .expect(400);
      const res = await http()
        .put(`/api/games/${g.id}/review`)
        .set(as(tokenA))
        .send(review)
        .expect(200);
      expect((res.body as GameBody).review).toMatchObject({
        accuracyWhite: 87.3,
        classes: ['best', 'good'],
      });
    });

    it('список: только свои, новые сверху, пагинация', async () => {
      const g1 = await newGame(tokenA);
      const g2 = await newGame(tokenA);
      await newGame(tokenB);
      const res = await http()
        .get('/api/games?limit=1&offset=0')
        .set(as(tokenA))
        .expect(200);
      const body = res.body as {
        items: { id: string; moveCount: number }[];
        total: number;
      };
      expect(body.total).toBe(2);
      expect(body.items).toHaveLength(1);
      expect(body.items[0].id).toBe(g2.id);
      const page2 = await http()
        .get('/api/games?limit=1&offset=1')
        .set(as(tokenA))
        .expect(200);
      expect((page2.body as typeof body).items[0].id).toBe(g1.id);
      await http().get('/api/games?limit=1000').set(as(tokenA)).expect(400);
    });

    it('удаление', async () => {
      const g = await newGame();
      await http().delete(`/api/games/${g.id}`).set(as(tokenA)).expect(204);
      await http().get(`/api/games/${g.id}`).set(as(tokenA)).expect(404);
    });
  });

  describe('positions', () => {
    it('сохранить, получить список, удалить; чужие не видно', async () => {
      const res = await http()
        .post('/api/positions')
        .set(as(tokenA))
        .send({
          fen: '4k3/8/8/8/8/8/8/4K2R w K - 0 1',
          title: '  Ладья против короля ',
          note: 'мат ладьёй',
        })
        .expect(201);
      const pos = res.body as { id: string; title: string };
      expect(pos.title).toBe('Ладья против короля');

      const listA = await http()
        .get('/api/positions')
        .set(as(tokenA))
        .expect(200);
      expect(listA.body).toHaveLength(1);
      const listB = await http()
        .get('/api/positions')
        .set(as(tokenB))
        .expect(200);
      expect(listB.body).toHaveLength(0);

      await http()
        .delete(`/api/positions/${pos.id}`)
        .set(as(tokenB))
        .expect(404);
      await http()
        .delete(`/api/positions/${pos.id}`)
        .set(as(tokenA))
        .expect(204);
    });

    it('невалидная позиция и пустое название → 400', async () => {
      await http()
        .post('/api/positions')
        .set(as(tokenA))
        .send({ fen: '8/8/8/8/8/8/8/8 w - - 0 1', title: 'Пусто' })
        .expect(400);
      await http()
        .post('/api/positions')
        .set(as(tokenA))
        .send({ fen: START, title: '   ' })
        .expect(400);
    });
  });
});
