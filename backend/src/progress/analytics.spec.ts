import { Chess } from 'chess.js';
import {
  phaseOf,
  phaseStats,
  pieceMaterial,
  skillMap,
  xpLevel,
} from './analytics';

describe('analytics', () => {
  it('материал в начальной позиции 62, эндшпиль ≤ 26', () => {
    expect(pieceMaterial(new Chess())).toBe(62);
    expect(phaseOf(62, 0)).toBe('opening');
    expect(phaseOf(62, 25)).toBe('middlegame');
    expect(phaseOf(26, 5)).toBe('endgame');
  });

  it('точность по стадиям: лучший ход 100, зевок снижает', () => {
    // Белые: e4 (лучший), Nf3 сыграл зевок по оценке
    const stats = phaseStats([
      {
        initialFen: new Chess().fen(),
        moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6'],
        userColor: 'w',
        classes: ['best', 'best', 'blunder', 'best'],
        evals: [30, 30, -500, -500],
      },
    ]);
    const opening = stats.find((s) => s.phase === 'opening')!;
    expect(opening.blunders).toBe(1);
    // первый ход пропущен, учитывается только g1f3: 30 → -500 — низкая точность
    expect(opening.moves).toBe(1);
    expect(opening.accuracy).toBeLessThan(30);
    expect(stats.find((s) => s.phase === 'endgame')!.accuracy).toBeNull();
  });

  it('точка зрения чёрных переворачивает оценку', () => {
    const stats = phaseStats([
      {
        initialFen: new Chess().fen(),
        moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6'],
        userColor: 'b',
        classes: ['best', 'good', 'best', 'good'],
        evals: [30, 40, 30, 35],
      },
    ]);
    const opening = stats.find((s) => s.phase === 'opening')!;
    expect(opening.moves).toBe(2);
    expect(opening.accuracy).toBeGreaterThan(90);
  });

  it('карта навыков суммирует темы группы', () => {
    const m = skillMap([
      { theme: 'fork', attempts: 4, solved: 3 },
      { theme: 'pin', attempts: 6, solved: 3 },
      { theme: 'mateIn1', attempts: 2, solved: 2 },
    ]);
    expect(m.find((g) => g.key === 'tactics')).toMatchObject({
      attempts: 10,
      solved: 6,
      percent: 60,
    });
    expect(m.find((g) => g.key === 'mate')!.percent).toBe(100);
    expect(m.find((g) => g.key === 'endgame')!.percent).toBeNull();
  });

  it('уровни по XP', () => {
    expect(xpLevel(0)).toEqual({ level: 1, current: 0, next: 50 });
    expect(xpLevel(49).level).toBe(1);
    expect(xpLevel(50)).toEqual({ level: 2, current: 0, next: 100 });
    expect(xpLevel(150).level).toBe(3);
  });
});
