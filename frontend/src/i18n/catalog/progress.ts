export const progress = {
  title: ["Прогресс", "Жетишкендик", "Progress"],
  subtitle: [
    "Опыт, серия, навыки и ошибки, к которым стоит вернуться",
    "Тажрыйба, катар күндөр, көндүмдөр жана кайра карай турган каталар",
    "Experience, streak, skills and mistakes worth revisiting",
  ],
  history: ["История", "Тарых", "History"],
  favorites: ["Избранное", "Тандалмалар", "Favorites"],
  level: ["Уровень", "Деңгээл", "Level"],
  xpLine: ["{xp} XP · до следующего {left}", "{xp} XP · кийинкисине чейин {left}", "{xp} XP · {left} to next"],
  xpOf: ["{current} из {next} XP", "{next} ичинен {current} XP", "{current} of {next} XP"],
  streak: ["Серия дней", "Катар күндөр", "Day streak"],
  streakToday: ["Сегодня уже занимались", "Бүгүн машыктыңыз", "Already trained today"],
  streakKeep: [
    "Позанимайтесь сегодня, чтобы не прервать",
    "Үзүлбөшү үчүн бүгүн машыгыңыз",
    "Train today to keep it going",
  ],
  streakStart: ["Начните серию сегодня", "Катарды бүгүн баштаңыз", "Start a streak today"],
  record: ["рекорд {n}", "рекорд {n}", "best {n}"],
  puzzleRating: ["Рейтинг задач", "Тапшырма рейтинги", "Puzzle rating"],
  solvedOf: ["Решено {solved} из {attempts}", "{attempts} ичинен {solved} чечилди", "Solved {solved} of {attempts}"],
  reviews: ["Повтор ошибок", "Каталарды кайталоо", "Mistake review"],
  reviewsLine: [
    "к повторению · в работе {active} · выучено {mastered}",
    "кайталоого · иште {active} · үйрөнүлдү {mastered}",
    "due · in progress {active} · learned {mastered}",
  ],
  reviewNow: ["Повторить сейчас →", "Азыр кайталоо →", "Review now →"],
  whatNext: ["Что делать дальше", "Андан ары эмне кылуу керек", "What to do next"],
  rec: {
    review: {
      title: ["Работа над ошибками", "Каталар үстүндө иштөө", "Fix your mistakes"],
      text: ["Пора повторить: {count}", "Кайталоо убактысы: {count}", "Due for review: {count}"],
    },
    lesson: {
      title: ["Следующий урок", "Кийинки сабак", "Next lesson"],
      text: ["{title}", "{title}", "{title}"],
    },
    theme: {
      title: ["Слабая тема", "Алсыз тема", "Weak theme"],
      text: ["{theme}: решено {percent}% задач", "{theme}: тапшырмалардын {percent}% чечилди", "{theme}: {percent}% solved"],
    },
    phase: {
      title: ["Слабая стадия партии", "Оюндун алсыз этабы", "Weak game phase"],
      text: ["{phase}: точность {accuracy}%", "{phase}: тактык {accuracy}%", "{phase}: accuracy {accuracy}%"],
    },
    play: {
      title: ["Сыграйте партию", "Бир оюн ойноңуз", "Play a game"],
      text: [
        "Партия с движком и разбор покажут ваши ошибки",
        "Кыймылдаткыч менен оюн жана талдоо каталарыңызды көрсөтөт",
        "A game against the engine and a review will show your mistakes",
      ],
    },
    streak: {
      title: ["Сохраните серию", "Катарды сактаңыз", "Keep your streak"],
      text: [
        "Серия {days} дн. — решите хотя бы одну задачу сегодня",
        "{days} күндүк катар — бүгүн жок дегенде бир тапшырма чечиңиз",
        "{days}-day streak — solve at least one puzzle today",
      ],
    },
    daily: {
      title: ["Задача дня", "Күндүн тапшырмасы", "Puzzle of the day"],
      text: ["Решите задачу дня", "Күндүн тапшырмасын чечиңиз", "Solve the puzzle of the day"],
    },
  },
  activity: ["Активность", "Активдүүлүк", "Activity"],
  activityHint: [
    "Задачи, уроки, партии и повторы за последние 17 недель",
    "Акыркы 17 жумадагы тапшырмалар, сабактар, оюндар жана кайталоолор",
    "Puzzles, lessons, games and reviews over the last 17 weeks",
  ],
  dayTitle: [
    "{date}: задач {puzzles}, уроков {lessons}, партий {games}, повторов {reviews}",
    "{date}: тапшырма {puzzles}, сабак {lessons}, оюн {games}, кайталоо {reviews}",
    "{date}: puzzles {puzzles}, lessons {lessons}, games {games}, reviews {reviews}",
  ],
  dayEmpty: ["{date}: нет занятий", "{date}: машыгуу жок", "{date}: no activity"],
  weekdays: ["Пн,,Ср,,Пт,,", "Дш,,Шш,,Жм,,", "Mon,,Wed,,Fri,,"],
  skills: ["Карта навыков", "Көндүмдөр картасы", "Skill map"],
  skillsEmpty: [
    "Решите несколько задач — и здесь появится карта сильных и слабых сторон",
    "Бир нече тапшырма чечиңиз — бул жерде күчтүү жана алсыз жактарыңыздын картасы пайда болот",
    "Solve a few puzzles and a map of your strengths and weaknesses will appear here",
  ],
  noData: ["нет данных", "маалымат жок", "no data"],
  skill: {
    mate: ["Матовые атаки", "Мат чабуулдары", "Mating attacks"],
    tactics: ["Тактика", "Тактика", "Tactics"],
    attack: ["Атака на короля", "Падышага чабуул", "King attack"],
    defense: ["Защита и спокойные ходы", "Коргонуу жана тынч жүрүштөр", "Defence and quiet moves"],
    opening: ["Дебют", "Дебют", "Opening"],
    middlegame: ["Миттельшпиль", "Миттельшпиль", "Middlegame"],
    endgame: ["Эндшпиль", "Эндшпиль", "Endgame"],
  },
  weakThemes: ["Слабые темы", "Алсыз темалар", "Weak themes"],
  ratingChartTitle: ["Рейтинг задач", "Тапшырма рейтинги", "Puzzle rating"],
  ratingChartEmpty: [
    "График появится после нескольких рейтинговых задач",
    "График бир нече рейтинг тапшырмасынан кийин пайда болот",
    "The chart appears after a few rated puzzles",
  ],
  ratingChart: ["График рейтинга", "Рейтинг графиги", "Rating chart"],
  phasesTitle: ["Точность в партиях по стадиям", "Оюндардагы этаптар боюнча тактык", "Accuracy by game phase"],
  phasesEmpty: [
    "Сыграйте партию с ботом и запустите разбор в <link>анализе</link> — здесь появится точность в дебюте, миттельшпиле и эндшпиле",
    "Бот менен ойноп, <link>талдоодо</link> оюнду талдаңыз — бул жерде дебют, миттельшпиль жана эндшпилдеги тактык пайда болот",
    "Play a game against the bot and run a review in <link>analysis</link> — accuracy in the opening, middlegame and endgame will appear here",
  ],
  phase: {
    opening: ["Дебют", "Дебют", "Opening"],
    middlegame: ["Миттельшпиль", "Миттельшпиль", "Middlegame"],
    endgame: ["Эндшпиль", "Эндшпиль", "Endgame"],
  },
  noMoves: ["нет ходов", "жүрүш жок", "no moves"],
  phaseErrors: [" · ошибок {mistakes}, зевков {blunders}", " · ката {mistakes}, одоно ката {blunders}", " · mistakes {mistakes}, blunders {blunders}"],
  gamesLine: [
    "Партий: {total} · побед {wins} · поражений {losses} · ничьих {draws} · разобрано {reviewed}",
    "Оюн: {total} · жеңиш {wins} · жеңилүү {losses} · тең {draws} · талданды {reviewed}",
    "Games: {total} · wins {wins} · losses {losses} · draws {draws} · reviewed {reviewed}",
  ],
  learning: ["Обучение", "Окуу", "Learning"],
  lessonsDone: ["Пройдено уроков: <b>{done}</b> из {total}", "Өтүлгөн сабактар: <b>{done}</b> / {total}", "Lessons completed: <b>{done}</b> of {total}"],
  nextLesson: ["Следующий урок: {title} →", "Кийинки сабак: {title} →", "Next lesson: {title} →"],
  achievementsTitle: ["Достижения · {unlocked} из {total}", "Жетишкендиктер · {total} ичинен {unlocked}", "Achievements · {unlocked} of {total}"],
  newAchievement: ["Новое достижение", "Жаңы жетишкендик", "New achievement"],
  ach: {
    puzzle_1: {
      title: ["Первая задача", "Биринчи тапшырма", "First puzzle"],
      text: ["Решите первую задачу", "Биринчи тапшырманы чечиңиз", "Solve your first puzzle"],
    },
    puzzle_10: {
      title: ["Разминка", "Жылытуу", "Warm-up"],
      text: ["Решите 10 задач", "10 тапшырма чечиңиз", "Solve 10 puzzles"],
    },
    puzzle_100: {
      title: ["Тактик", "Тактик", "Tactician"],
      text: ["Решите 100 задач", "100 тапшырма чечиңиз", "Solve 100 puzzles"],
    },
    puzzle_500: {
      title: ["Охотник за комбинациями", "Комбинация мергенчиси", "Combination hunter"],
      text: ["Решите 500 задач", "500 тапшырма чечиңиз", "Solve 500 puzzles"],
    },
    puzzle_1000: {
      title: ["Тысяча задач", "Миң тапшырма", "A thousand puzzles"],
      text: ["Решите 1000 задач", "1000 тапшырма чечиңиз", "Solve 1000 puzzles"],
    },
    lesson_1: {
      title: ["Первый урок", "Биринчи сабак", "First lesson"],
      text: ["Пройдите первый урок", "Биринчи сабакты өтүңүз", "Complete your first lesson"],
    },
    lesson_10: {
      title: ["Прилежный ученик", "Тырышчаак окуучу", "Diligent student"],
      text: ["Пройдите 10 уроков", "10 сабак өтүңүз", "Complete 10 lessons"],
    },
    lesson_50: {
      title: ["Знаток", "Билерман", "Expert"],
      text: ["Пройдите 50 уроков", "50 сабак өтүңүз", "Complete 50 lessons"],
    },
    lesson_perfect: {
      title: ["Без ошибок", "Катасыз", "Flawless"],
      text: ["Пройдите урок на 100%", "Сабакты 100% өтүңүз", "Complete a lesson with 100%"],
    },
    course_1: {
      title: ["Курс пройден", "Курс өтүлдү", "Course completed"],
      text: ["Пройдите все уроки одного курса", "Бир курстун бардык сабактарын өтүңүз", "Complete every lesson of a course"],
    },
    game_1: {
      title: ["Первая партия", "Биринчи оюн", "First game"],
      text: ["Доиграйте партию с движком", "Кыймылдаткыч менен оюнду аягына чейин ойноңуз", "Finish a game against the engine"],
    },
    win_1: {
      title: ["Первая победа", "Биринчи жеңиш", "First win"],
      text: ["Победите движок", "Кыймылдаткычты жеңиңиз", "Beat the engine"],
    },
    win_level_5: {
      title: ["Укротитель бота", "Ботту багындыруучу", "Bot tamer"],
      text: [
        "Победите движок 5-го уровня или выше",
        "5-деңгээлдеги же андан жогору кыймылдаткычты жеңиңиз",
        "Beat the engine at level 5 or higher",
      ],
    },
    win_level_8: {
      title: ["Гроза машин", "Машиналардын коркунучу", "Machine slayer"],
      text: [
        "Победите движок 8-го уровня или выше",
        "8-деңгээлдеги же андан жогору кыймылдаткычты жеңиңиз",
        "Beat the engine at level 8 or higher",
      ],
    },
    win_level_10: {
      title: ["Чемпион", "Чемпион", "Champion"],
      text: ["Победите движок 10-го уровня", "10-деңгээлдеги кыймылдаткычты жеңиңиз", "Beat the engine at level 10"],
    },
    streak_3: {
      title: ["Три дня подряд", "Катары менен үч күн", "Three days in a row"],
      text: ["Занимайтесь 3 дня подряд", "3 күн катары менен машыгыңыз", "Train 3 days in a row"],
    },
    streak_7: {
      title: ["Неделя без пропусков", "Калтырбаган жума", "A full week"],
      text: ["Занимайтесь 7 дней подряд", "7 күн катары менен машыгыңыз", "Train 7 days in a row"],
    },
    streak_30: {
      title: ["Месяц практики", "Бир айлык машыгуу", "A month of practice"],
      text: ["Занимайтесь 30 дней подряд", "30 күн катары менен машыгыңыз", "Train 30 days in a row"],
    },
    streak_100: {
      title: ["Сто дней", "Жүз күн", "A hundred days"],
      text: ["Занимайтесь 100 дней подряд", "100 күн катары менен машыгыңыз", "Train 100 days in a row"],
    },
    rating_1700: {
      title: ["Рейтинг 1700", "Рейтинг 1700", "Rating 1700"],
      text: ["Достигните рейтинга задач 1700", "Тапшырма рейтинги 1700гө жетсин", "Reach a puzzle rating of 1700"],
    },
    rating_2000: {
      title: ["Рейтинг 2000", "Рейтинг 2000", "Rating 2000"],
      text: ["Достигните рейтинга задач 2000", "Тапшырма рейтинги 2000ге жетсин", "Reach a puzzle rating of 2000"],
    },
    rating_2300: {
      title: ["Рейтинг 2300", "Рейтинг 2300", "Rating 2300"],
      text: ["Достигните рейтинга задач 2300", "Тапшырма рейтинги 2300гө жетсин", "Reach a puzzle rating of 2300"],
    },
    review_10: {
      title: ["Работа над ошибками", "Каталар үстүндө иш", "Learning from mistakes"],
      text: ["Повторите 10 ошибок", "10 катаны кайталаңыз", "Review 10 mistakes"],
    },
    review_100: {
      title: ["Ничего не забываю", "Эч нерсе унутпайм", "Nothing forgotten"],
      text: ["Повторите 100 ошибок", "100 катаны кайталаңыз", "Review 100 mistakes"],
    },
  },
} as const;
