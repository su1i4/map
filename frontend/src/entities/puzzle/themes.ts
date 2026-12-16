/** Темы задач Lichess → русские названия и группы для меню. */
export interface ThemeInfo {
  name: string;
  description?: string;
}

export const THEMES: Record<string, ThemeInfo> = {
  mate: { name: "Мат", description: "Задачи, которые заканчиваются матом" },
  mateIn1: { name: "Мат в 1 ход", description: "Найдите матующий ход" },
  mateIn2: { name: "Мат в 2 хода" },
  mateIn3: { name: "Мат в 3 хода" },
  mateIn4: { name: "Мат в 4 хода" },
  mateIn5: { name: "Мат в 5+ ходов" },
  backRankMate: { name: "Мат по последней горизонтали", description: "Король заперт своими пешками" },
  smotheredMate: { name: "Спёртый мат", description: "Конь матует короля, окружённого своими фигурами" },
  anastasiaMate: { name: "Мат Анастасии" },
  arabianMate: { name: "Арабский мат", description: "Ладья и конь против короля в углу" },
  bodenMate: { name: "Мат Бодена", description: "Два слона на скрещённых диагоналях" },
  doubleBishopMate: { name: "Мат двумя слонами" },
  dovetailMate: { name: "Мат «ласточкин хвост»" },
  hookMate: { name: "Мат «крюк»" },
  killBoxMate: { name: "Мат «коробка»" },
  vukovicMate: { name: "Мат Вуковича" },
  cornerMate: { name: "Мат в углу" },
  triangleMate: { name: "Мат «треугольник»" },
  balestraMate: { name: "Мат «балестра»" },
  blindSwineMate: { name: "Мат «слепые свиньи»" },
  morphysMate: { name: "Мат Морфи" },
  operaMate: { name: "Оперный мат" },
  pillsburysMate: { name: "Мат Пильсбери" },
  swallowstailMate: { name: "Мат «хвост ласточки»" },

  fork: { name: "Вилка", description: "Одна фигура нападает на две сразу" },
  pin: { name: "Связка", description: "Фигура не может уйти, не открыв более ценную" },
  skewer: { name: "Сквозной удар", description: "Атака через ценную фигуру на ту, что за ней" },
  discoveredAttack: { name: "Вскрытое нападение", description: "Фигура уходит и открывает атаку другой" },
  doubleCheck: { name: "Двойной шах" },
  deflection: { name: "Отвлечение", description: "Уводим защитника с важного поля" },
  attraction: { name: "Завлечение", description: "Заманиваем фигуру на плохое поле" },
  interference: { name: "Перекрытие" },
  clearance: { name: "Освобождение поля или линии" },
  capturingDefender: { name: "Уничтожение защитника" },
  intermezzo: { name: "Промежуточный ход" },
  xRayAttack: { name: "Рентген" },
  trappedPiece: { name: "Ловля фигуры" },
  hangingPiece: { name: "Висящая фигура", description: "Фигура осталась без защиты" },
  quietMove: { name: "Тихий ход", description: "Не шах и не взятие, но решает" },
  defensiveMove: { name: "Защитный ход" },
  zugzwang: { name: "Цугцванг", description: "Любой ход ухудшает позицию" },
  sacrifice: { name: "Жертва", description: "Отдать материал ради атаки или мата" },

  attackingF2F7: { name: "Атака на f2/f7" },
  kingsideAttack: { name: "Атака на королевском фланге" },
  queensideAttack: { name: "Атака на ферзевом фланге" },
  exposedKing: { name: "Открытый король" },

  promotion: { name: "Превращение пешки" },
  underPromotion: { name: "Слабое превращение" },
  advancedPawn: { name: "Продвинутая пешка" },
  enPassant: { name: "Взятие на проходе" },
  castling: { name: "Рокировка" },

  opening: { name: "Дебют" },
  middlegame: { name: "Миттельшпиль" },
  endgame: { name: "Эндшпиль" },

  pawnEndgame: { name: "Пешечный эндшпиль" },
  rookEndgame: { name: "Ладейный эндшпиль" },
  bishopEndgame: { name: "Слоновый эндшпиль" },
  knightEndgame: { name: "Коневой эндшпиль" },
  queenEndgame: { name: "Ферзевый эндшпиль" },
  queenRookEndgame: { name: "Ферзь и ладья" },

  oneMove: { name: "В один ход" },
  short: { name: "Короткие (2 хода)" },
  long: { name: "Длинные (3 хода)" },
  veryLong: { name: "Очень длинные (4+)" },

  advantage: { name: "Получить перевес" },
  crushing: { name: "Решающий перевес" },
  equality: { name: "Спасти партию" },

  master: { name: "Партии мастеров" },
  masterVsMaster: { name: "Мастер против мастера" },
  superGM: { name: "Партии супергроссмейстеров" },
};

export const THEME_GROUPS: { title: string; themes: string[] }[] = [
  { title: "Маты", themes: ["mateIn1", "mateIn2", "mateIn3", "mateIn4", "mateIn5", "backRankMate", "smotheredMate", "arabianMate", "anastasiaMate", "bodenMate", "doubleBishopMate", "dovetailMate", "hookMate", "killBoxMate", "vukovicMate"] },
  { title: "Тактика", themes: ["fork", "pin", "skewer", "discoveredAttack", "doubleCheck", "deflection", "attraction", "capturingDefender", "interference", "clearance", "intermezzo", "xRayAttack", "trappedPiece", "hangingPiece", "quietMove", "defensiveMove", "zugzwang"] },
  { title: "Жертвы и атака", themes: ["sacrifice", "attackingF2F7", "kingsideAttack", "queensideAttack", "exposedKing"] },
  { title: "Фаза партии", themes: ["opening", "middlegame", "endgame"] },
  { title: "Эндшпиль", themes: ["pawnEndgame", "rookEndgame", "bishopEndgame", "knightEndgame", "queenEndgame", "queenRookEndgame"] },
  { title: "Особые ходы", themes: ["promotion", "underPromotion", "advancedPawn", "enPassant", "castling"] },
  { title: "Длина решения", themes: ["oneMove", "short", "long", "veryLong"] },
  { title: "Цель", themes: ["crushing", "advantage", "equality"] },
  { title: "Из партий мастеров", themes: ["master", "masterVsMaster", "superGM"] },
];

export function themeName(key: string): string {
  return THEMES[key]?.name ?? key;
}
