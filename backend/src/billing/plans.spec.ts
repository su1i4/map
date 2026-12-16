import { applyPromo, extendUntil } from './plans';

describe('plans', () => {
  it('скидка по промокоду округляется до сома и не уходит в минус', () => {
    expect(applyPromo(399, 20)).toBe(319);
    expect(applyPromo(399, 100)).toBe(0);
    expect(applyPromo(2990, 15)).toBe(2542);
  });

  it('продление: от текущего конца, если Premium ещё идёт, иначе от сейчас', () => {
    const now = new Date('2026-12-01T00:00:00Z');
    const later = new Date('2026-12-10T00:00:00Z');
    expect(extendUntil(later, 30, now).toISOString()).toBe(
      '2027-01-09T00:00:00.000Z',
    );
    expect(
      extendUntil(new Date('2026-11-01T00:00:00Z'), 30, now).toISOString(),
    ).toBe('2026-12-31T00:00:00.000Z');
    expect(extendUntil(null, 7, now).toISOString()).toBe(
      '2026-12-08T00:00:00.000Z',
    );
  });
});
