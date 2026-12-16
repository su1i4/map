import { MASTERED_DAYS, MIN_EASE, schedule, START_EASE } from './srs';

const now = new Date('2026-01-10T12:00:00Z');
const fresh = { intervalDays: 0, ease: START_EASE, reps: 0, lapses: 0 };
const days = (d: Date) => (d.getTime() - now.getTime()) / 86_400_000;

describe('schedule (SM-2)', () => {
  it('первый верный ответ — через день, второй — через 3 дня', () => {
    const a = schedule(fresh, true, now);
    expect(a.intervalDays).toBe(1);
    expect(days(a.dueAt)).toBe(1);
    const b = schedule(a, true, now);
    expect(b.intervalDays).toBe(3);
    expect(b.reps).toBe(2);
  });

  it('дальше интервал растёт умножением на лёгкость', () => {
    const s = { intervalDays: 3, ease: 2.5, reps: 2, lapses: 0 };
    const c = schedule(s, true, now);
    expect(c.intervalDays).toBe(8); // round(3 * 2.5)
    expect(c.ease).toBe(2.55);
  });

  it('ошибка: сброс повторов, лёгкость −0.2, снова через 10 минут', () => {
    const s = { intervalDays: 8, ease: 2.5, reps: 3, lapses: 1 };
    const w = schedule(s, false, now);
    expect(w.reps).toBe(0);
    expect(w.intervalDays).toBe(0);
    expect(w.ease).toBe(2.3);
    expect(w.lapses).toBe(2);
    expect(w.dueAt.getTime() - now.getTime()).toBe(10 * 60_000);
    expect(w.mastered).toBe(false);
  });

  it('лёгкость не опускается ниже минимума и не растёт выше 3', () => {
    let s = { ...fresh, ease: 1.35 };
    s = schedule(s, false, now);
    expect(s.ease).toBe(MIN_EASE);
    const hi = schedule(
      { intervalDays: 3, ease: 3, reps: 2, lapses: 0 },
      true,
      now,
    );
    expect(hi.ease).toBe(3);
  });

  it('карточка выучена, когда интервал превышает порог', () => {
    let s = schedule(fresh, true, now);
    let n = 0;
    while (!s.mastered && n < 20) {
      s = schedule(s, true, now);
      n++;
    }
    expect(s.mastered).toBe(true);
    expect(s.intervalDays).toBeGreaterThan(MASTERED_DAYS);
    expect(n).toBeLessThan(8);
  });
});
