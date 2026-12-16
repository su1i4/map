import { levelForRating, nextTarget, PLACEMENT_START } from './placement.logic';

describe('placement', () => {
  it('лесенка: верно — вверх, ошибка — вниз, шаг уменьшается', () => {
    expect(nextTarget(PLACEMENT_START, 0, true)).toBe(1600);
    expect(nextTarget(1600, 1, false)).toBe(1300);
    expect(nextTarget(1300, 7, true)).toBe(1380);
  });

  it('границы 600..2600', () => {
    expect(nextTarget(700, 0, false)).toBe(600);
    expect(nextTarget(2500, 0, true)).toBe(2600);
  });

  it('все ошибки → нижний уровень, все верно → эксперт', () => {
    let lo = PLACEMENT_START;
    let hi = PLACEMENT_START;
    for (let i = 0; i < 8; i++) {
      lo = nextTarget(lo, i, false);
      hi = nextTarget(hi, i, true);
    }
    expect(levelForRating(lo)).toBe(1);
    expect(levelForRating(hi)).toBe(6);
  });

  it('уровни по рейтингу', () => {
    expect(levelForRating(999)).toBe(1);
    expect(levelForRating(1000)).toBe(2);
    expect(levelForRating(1599)).toBe(3);
    expect(levelForRating(1900)).toBe(5);
  });
});
