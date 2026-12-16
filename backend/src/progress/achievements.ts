/** Метрики, по которым открываются достижения. */
export interface ProgressMetrics {
  puzzlesSolved: number;
  lessonsCompleted: number;
  perfectLessons: number;
  coursesCompleted: number;
  gamesFinished: number;
  gamesWon: number;
  maxWinLevel: number;
  bestStreak: number;
  /** Рейтинг задач (0, пока рейтинг предварительный) */
  puzzleRating: number;
  reviewsDone: number;
}

export interface AchievementDef {
  code: string;
  title: string;
  description: string;
  icon: string;
  metric: keyof ProgressMetrics;
  threshold: number;
}

const a = (
  code: string,
  icon: string,
  title: string,
  description: string,
  metric: keyof ProgressMetrics,
  threshold: number,
): AchievementDef => ({ code, icon, title, description, metric, threshold });

export const ACHIEVEMENTS: AchievementDef[] = [
  a(
    'puzzle_1',
    '🧩',
    'Первая задача',
    'Решите первую задачу',
    'puzzlesSolved',
    1,
  ),
  a('puzzle_10', '🧩', 'Разминка', 'Решите 10 задач', 'puzzlesSolved', 10),
  a('puzzle_100', '🎯', 'Тактик', 'Решите 100 задач', 'puzzlesSolved', 100),
  a(
    'puzzle_500',
    '🎯',
    'Охотник за комбинациями',
    'Решите 500 задач',
    'puzzlesSolved',
    500,
  ),
  a(
    'puzzle_1000',
    '🏹',
    'Тысяча задач',
    'Решите 1000 задач',
    'puzzlesSolved',
    1000,
  ),
  a(
    'lesson_1',
    '📘',
    'Первый урок',
    'Пройдите первый урок',
    'lessonsCompleted',
    1,
  ),
  a(
    'lesson_10',
    '📚',
    'Прилежный ученик',
    'Пройдите 10 уроков',
    'lessonsCompleted',
    10,
  ),
  a('lesson_50', '🎓', 'Знаток', 'Пройдите 50 уроков', 'lessonsCompleted', 50),
  a(
    'lesson_perfect',
    '💯',
    'Без ошибок',
    'Пройдите урок на 100%',
    'perfectLessons',
    1,
  ),
  a(
    'course_1',
    '🏅',
    'Курс пройден',
    'Пройдите все уроки одного курса',
    'coursesCompleted',
    1,
  ),
  a(
    'game_1',
    '♟️',
    'Первая партия',
    'Доиграйте партию с движком',
    'gamesFinished',
    1,
  ),
  a('win_1', '🏆', 'Первая победа', 'Победите движок', 'gamesWon', 1),
  a(
    'win_level_5',
    '🤖',
    'Укротитель бота',
    'Победите движок 5-го уровня или выше',
    'maxWinLevel',
    5,
  ),
  a(
    'win_level_8',
    '🦾',
    'Гроза машин',
    'Победите движок 8-го уровня или выше',
    'maxWinLevel',
    8,
  ),
  a(
    'win_level_10',
    '👑',
    'Чемпион',
    'Победите движок 10-го уровня',
    'maxWinLevel',
    10,
  ),
  a(
    'streak_3',
    '🔥',
    'Три дня подряд',
    'Занимайтесь 3 дня подряд',
    'bestStreak',
    3,
  ),
  a(
    'streak_7',
    '🔥',
    'Неделя без пропусков',
    'Занимайтесь 7 дней подряд',
    'bestStreak',
    7,
  ),
  a(
    'streak_30',
    '🌋',
    'Месяц практики',
    'Занимайтесь 30 дней подряд',
    'bestStreak',
    30,
  ),
  a(
    'streak_100',
    '☄️',
    'Сто дней',
    'Занимайтесь 100 дней подряд',
    'bestStreak',
    100,
  ),
  a(
    'rating_1700',
    '📈',
    'Рейтинг 1700',
    'Достигните рейтинга задач 1700',
    'puzzleRating',
    1700,
  ),
  a(
    'rating_2000',
    '📈',
    'Рейтинг 2000',
    'Достигните рейтинга задач 2000',
    'puzzleRating',
    2000,
  ),
  a(
    'rating_2300',
    '🚀',
    'Рейтинг 2300',
    'Достигните рейтинга задач 2300',
    'puzzleRating',
    2300,
  ),
  a(
    'review_10',
    '🔁',
    'Работа над ошибками',
    'Повторите 10 ошибок',
    'reviewsDone',
    10,
  ),
  a(
    'review_100',
    '🔁',
    'Ничего не забываю',
    'Повторите 100 ошибок',
    'reviewsDone',
    100,
  ),
];

export const ACHIEVEMENT_BY_CODE = new Map(
  ACHIEVEMENTS.map((d) => [d.code, d]),
);

/** Коды достижений, условия которых выполнены. */
export function earnedCodes(m: ProgressMetrics): string[] {
  return ACHIEVEMENTS.filter((d) => m[d.metric] >= d.threshold).map(
    (d) => d.code,
  );
}
