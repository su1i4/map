import { ACHIEVEMENTS, earnedCodes, ProgressMetrics } from './achievements';

const zero: ProgressMetrics = {
  puzzlesSolved: 0,
  lessonsCompleted: 0,
  perfectLessons: 0,
  coursesCompleted: 0,
  gamesFinished: 0,
  gamesWon: 0,
  maxWinLevel: 0,
  bestStreak: 0,
  puzzleRating: 0,
  reviewsDone: 0,
};

describe('achievements', () => {
  it('коды уникальны', () => {
    const codes = ACHIEVEMENTS.map((a) => a.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('с нуля ничего не открыто', () => {
    expect(earnedCodes(zero)).toEqual([]);
  });

  it('пороги: ровно на границе открывается', () => {
    const got = earnedCodes({
      ...zero,
      puzzlesSolved: 10,
      bestStreak: 7,
      maxWinLevel: 5,
    });
    expect(got).toEqual(
      expect.arrayContaining([
        'puzzle_1',
        'puzzle_10',
        'streak_3',
        'streak_7',
        'win_level_5',
      ]),
    );
    expect(got).not.toContain('puzzle_100');
    expect(got).not.toContain('win_level_8');
  });
});
