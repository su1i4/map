import { updateGlicko } from './glicko2';

describe('Glicko-2', () => {
  it('совпадает с примером из статьи Глickman', () => {
    const r = updateGlicko({ rating: 1500, rd: 200, volatility: 0.06 }, [
      { rating: 1400, rd: 30, score: 1 },
      { rating: 1550, rd: 100, score: 0 },
      { rating: 1700, rd: 300, score: 0 },
    ]);
    expect(r.rating).toBeCloseTo(1464.06, 1);
    expect(r.rd).toBeCloseTo(151.52, 1);
    expect(r.volatility).toBeCloseTo(0.05999, 4);
  });

  it('решил сложную задачу → рейтинг растёт, провалил лёгкую → падает', () => {
    const p = { rating: 1500, rd: 120, volatility: 0.06 };
    const win = updateGlicko(p, [{ rating: 1800, rd: 80, score: 1 }]);
    const loss = updateGlicko(p, [{ rating: 1200, rd: 80, score: 0 }]);
    expect(win.rating).toBeGreaterThan(1500);
    expect(loss.rating).toBeLessThan(1500);
    // за сложную задачу даётся больше, чем за лёгкую
    const easyWin = updateGlicko(p, [{ rating: 1200, rd: 80, score: 1 }]);
    expect(win.rating - 1500).toBeGreaterThan(easyWin.rating - 1500);
  });

  it('без партий растёт только RD', () => {
    const r = updateGlicko({ rating: 1700, rd: 50, volatility: 0.06 }, []);
    expect(r.rating).toBe(1700);
    expect(r.rd).toBeGreaterThan(50);
  });
});
