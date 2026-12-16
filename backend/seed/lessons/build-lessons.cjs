// Генератор стартовых уроков (уровни 0–1). Правильные ответы считаются через chess.js,
// а не пишутся руками — так в уроках не будет шахматных ошибок.
// Запуск: node seed/lessons/build-lessons.cjs  → seed/lessons/lessons.json
const { Chess } = require("chess.js");
const { writeFileSync, readFileSync } = require("node:fs");
const { join } = require("node:path");

const sq = (s) => s;
/** Поля, куда может пойти фигура с поля square (ходят белые) */
function targets(fen, square) {
  return new Chess(fen).moves({ square, verbose: true }).map((m) => m.to);
}
/** Поля, куда можно поставить фигуру piece, чтобы был мат (ход переходит к сопернику) */
function mateSquares(fen, piece) {
  const out = [];
  const color = piece[0];
  for (const f of "abcdefgh") for (let r = 1; r <= 8; r++) {
    const s = f + r;
    const c = new Chess(fen);
    if (c.get(s)) continue;
    c.put({ type: piece[1].toLowerCase(), color }, s);
    const parts = c.fen().split(" ");
    parts[1] = color === "w" ? "b" : "w";
    parts[3] = "-";
    try {
      const after = new Chess(parts.join(" "));
      if (after.isCheckmate()) out.push(s);
    } catch {}
  }
  return out;
}
/** Позиция и ход из проверенной Stockfish задачи (seed/puzzles-seed.csv) */
const PUZZLES = new Map(
  readFileSync(join(__dirname, "..", "puzzles-seed.csv"), "utf8").trim().split("\n").slice(1).map((l) => {
    const [id, fen, moves] = l.split(",");
    const c = new Chess(fen);
    const ms = moves.split(" ");
    c.move({ from: ms[0].slice(0, 2), to: ms[0].slice(2, 4) });
    return [id, { fen: c.fen(), solution: ms.slice(1) }];
  }),
);
const fromPuzzle = (id, text, extra = {}) => ({ type: "findMove", text, ...PUZZLES.get(id), ...extra });

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
// Учебные позиции: короли стоят в стороне, чтобы не мешать линиям фигуры
const ROOK = "k7/8/8/8/3R4/8/8/7K w - - 0 1";
const BISHOP = "k7/8/8/8/3B4/8/8/7K w - - 0 1";
const QUEEN = "k7/8/8/8/3Q4/8/8/7K w - - 0 1";
const KNIGHT = "k7/8/8/8/4N3/8/8/7K w - - 0 1";
const KING = "k7/8/8/8/4K3/8/8/8 w - - 0 1";
const PAWN_START = "k7/8/8/8/8/8/4P3/7K w - - 0 1";
const PAWN_CAPTURE = "k7/8/8/3p1n2/4P3/8/8/7K w - - 0 1";
const BLOCKED_ROOK = "k7/8/3p4/8/3R1P2/8/8/7K w - - 0 1";

const courses = [
  {
    slug: "pieces", level: 0, order: 1, title: "Как ходят фигуры",
    description: "Доска, координаты и ходы всех шести фигур",
    lessons: [
      {
        slug: "board", title: "Шахматная доска", summary: "64 поля, вертикали, горизонтали и координаты", xp: 10,
        steps: [
          { type: "theory", title: "Доска", text: "Шахматная доска — это 64 поля, светлые и тёмные по очереди. Доску ставят так, чтобы справа внизу у каждого игрока было светлое поле.", fen: START },
          { type: "theory", title: "Координаты", text: "Вертикали обозначают буквами a–h (слева направо для белых), горизонтали — цифрами 1–8 (снизу вверх). Каждое поле имеет имя: буква + цифра. Например, белый король стоит на e1, а чёрный — на e8.", fen: START, highlights: ["e1", "e8"] },
          { type: "choice", question: "Сколько полей на шахматной доске?", options: ["32", "64", "100"], correct: 1, explanation: "8 вертикалей × 8 горизонталей = 64 поля." },
          { type: "clickSquares", text: "Нажмите на поле e4", fen: START, squares: ["e4"], explanation: "Вертикаль e, горизонталь 4." },
          { type: "clickSquares", text: "Нажмите на поля, где стоят белые ладьи", fen: START, squares: ["a1", "h1"], explanation: "Ладьи стоят в углах: a1 и h1." },
          { type: "choice", question: "Где в начале партии стоит белый ферзь?", fen: START, options: ["d1", "e1", "d8"], correct: 0, explanation: "Ферзь любит свой цвет: белый ферзь — на светлом поле d1." },
        ],
      },
      {
        slug: "rook", title: "Ладья", summary: "Ходит по прямым линиям на любое расстояние", xp: 10,
        steps: [
          { type: "theory", title: "Как ходит ладья", text: "Ладья ходит по вертикали и горизонтали на любое число полей, пока путь свободен. Перепрыгивать через фигуры она не умеет.", fen: ROOK, arrows: [{ from: "d4", to: "d8" }, { from: "d4", to: "a4" }, { from: "d4", to: "h4" }, { from: "d4", to: "d1" }] },
          { type: "clickSquares", text: "Отметьте все поля, куда может пойти ладья с d4", fen: ROOK, squares: targets(ROOK, "d4"), explanation: "Вся вертикаль d и вся горизонталь 4 — 14 полей." },
          { type: "theory", title: "Препятствия", text: "Своя фигура закрывает путь. Чужую фигуру можно взять: ладья встаёт на её место, дальше идти нельзя.", fen: BLOCKED_ROOK },
          { type: "clickSquares", text: "Куда может пойти ладья теперь? (Белая пешка на f4 мешает, чёрную пешку d6 можно взять)", fen: BLOCKED_ROOK, squares: targets(BLOCKED_ROOK, "d4") },
          { type: "choice", question: "Может ли ладья ходить по диагонали?", options: ["Да", "Нет"], correct: 1 },
        ],
      },
      {
        slug: "bishop", title: "Слон", summary: "Ходит по диагоналям и всегда остаётся на полях одного цвета", xp: 10,
        steps: [
          { type: "theory", title: "Как ходит слон", text: "Слон ходит по диагонали на любое число полей. Поэтому он всю партию стоит на полях одного цвета: у каждого игрока есть светлопольный и тёмнопольный слон.", fen: BISHOP, arrows: [{ from: "d4", to: "h8" }, { from: "d4", to: "a7" }, { from: "d4", to: "a1" }, { from: "d4", to: "g1" }] },
          { type: "clickSquares", text: "Отметьте все поля, куда может пойти слон с d4", fen: BISHOP, squares: targets(BISHOP, "d4") },
          { type: "choice", question: "Слон стоит на тёмном поле. Может ли он попасть на светлое?", options: ["Да, если сходит дважды", "Никогда"], correct: 1 },
        ],
      },
      {
        slug: "queen", title: "Ферзь", summary: "Самая сильная фигура: ходит как ладья и слон вместе", xp: 10,
        steps: [
          { type: "theory", title: "Как ходит ферзь", text: "Ферзь ходит и по прямым, и по диагоналям на любое расстояние. Это самая сильная фигура — берегите её.", fen: QUEEN },
          { type: "clickSquares", text: "Отметьте все поля, куда может пойти ферзь с d4", fen: QUEEN, squares: targets(QUEEN, "d4"), explanation: `Ферзь с центра контролирует ${targets(QUEEN, "d4").length} полей!` },
          { type: "choice", question: "Ферзь = …", options: ["ладья + слон", "конь + слон", "две ладьи"], correct: 0 },
        ],
      },
      {
        slug: "knight", title: "Конь", summary: "Ходит буквой «Г» и умеет перепрыгивать", xp: 10,
        steps: [
          { type: "theory", title: "Как ходит конь", text: "Конь ходит буквой «Г»: на два поля по прямой и на одно в сторону. Это единственная фигура, которая перепрыгивает через другие. После каждого хода конь меняет цвет поля.", fen: KNIGHT, arrows: [{ from: "e4", to: "f6" }, { from: "e4", to: "c3" }] },
          { type: "clickSquares", text: "Отметьте все поля, куда может прыгнуть конь с e4", fen: KNIGHT, squares: targets(KNIGHT, "e4"), explanation: "Из центра конь контролирует 8 полей. В углу — всего 2: «конь на краю доски стоит плохо»." },
          { type: "clickSquares", text: "А куда может пойти конь g1 в начальной позиции?", fen: START, squares: targets(START, "g1"), explanation: "Через пешки конь перепрыгивает — поэтому им можно ходить первым ходом." },
        ],
      },
      {
        slug: "king", title: "Король", summary: "Самая важная фигура: ходит на одно поле", xp: 10,
        steps: [
          { type: "theory", title: "Как ходит король", text: "Король ходит на одно поле в любую сторону. Короля нельзя взять, и нельзя ставить его под удар. Партия идёт за короля: кто поставил мат — тот победил.", fen: KING },
          { type: "clickSquares", text: "Отметьте все поля, куда может пойти король с e4", fen: KING, squares: targets(KING, "e4") },
          { type: "choice", question: "Можно ли пойти королём на поле, которое бьёт фигура соперника?", options: ["Можно", "Нельзя"], correct: 1, explanation: "Король никогда не может оказаться под ударом." },
        ],
      },
      {
        slug: "pawn", title: "Пешка", summary: "Ходит вперёд, бьёт по диагонали", xp: 10,
        steps: [
          { type: "theory", title: "Как ходит пешка", text: "Пешка ходит только вперёд на одно поле. С начальной позиции — можно на одно или на два поля. Назад пешка не ходит.", fen: PAWN_START },
          { type: "clickSquares", text: "Куда может пойти пешка e2?", fen: PAWN_START, squares: targets(PAWN_START, "e2") },
          { type: "theory", title: "Как бьёт пешка", text: "Бьёт пешка не так, как ходит: на одно поле вперёд по диагонали. Если впереди стоит фигура, пешка дальше пройти не может.", fen: PAWN_CAPTURE, arrows: [{ from: "e4", to: "d5" }, { from: "e4", to: "f5" }] },
          { type: "clickSquares", text: "Какие ходы есть у пешки e4?", fen: PAWN_CAPTURE, squares: targets(PAWN_CAPTURE, "e4") },
          { type: "findMove", text: "Возьмите пешкой коня", fen: PAWN_CAPTURE, solution: ["e4f5"] },
        ],
      },
    ],
  },
  {
    slug: "rules", level: 0, order: 2, title: "Правила игры",
    description: "Шах, мат, пат, рокировка, взятие на проходе и превращение пешки",
    lessons: [
      {
        slug: "check", title: "Шах и защита от шаха", summary: "Три способа защититься", xp: 15,
        steps: [
          { type: "theory", title: "Шах", text: "Шах — это нападение на короля. На шах нужно ответить сразу. Есть три способа: уйти королём, закрыться другой фигурой или взять атакующую фигуру.", fen: "4k3/8/8/8/8/8/8/4R1K1 b - - 0 1", arrows: [{ from: "e1", to: "e8" }] },
          { type: "findMove", text: "Чёрная ладья даёт шах. Возьмите её!", fen: "4k3/8/8/8/8/8/4r3/4K3 w - - 0 1", solution: ["e1e2"], explanation: "Ладья без защиты — король может её взять." },
          { type: "findMove", text: "Шах ферзём. Закройтесь слоном", fen: "4k3/8/8/q7/8/8/8/2B1K3 w - - 0 1", solution: ["c1d2"], explanation: "Слон встал между ферзём и королём — шаха больше нет." },
          { type: "choice", question: "Можно ли не отвечать на шах и сделать другой ход?", options: ["Можно", "Нельзя"], correct: 1 },
        ],
      },
      {
        slug: "checkmate", title: "Мат", summary: "Шах, от которого нет защиты", xp: 15,
        steps: [
          { type: "theory", title: "Мат", text: "Мат — это шах, от которого нельзя защититься: королю некуда уйти, закрыться нечем и атакующую фигуру взять нельзя. Мат заканчивает партию. На доске — самый быстрый мат в шахматах.", fen: after("1. f3 e5 2. g4 Qh4#"), arrows: [{ from: "h4", to: "e1" }] },
          fromPuzzle("seed11", "Детский мат: поставьте мат в 1 ход", { hint: "Слабое место чёрных — поле f7", explanation: "Ферзь бьёт f7 под защитой слона. Королю некуда уйти." }),
          fromPuzzle("seed03", "Поставьте мат в 1 ход", { hint: "Ферзь и слон смотрят на h7" }),
          { type: "choice", question: "Чем мат отличается от шаха?", options: ["От мата нет защиты", "Мат ставит только ферзь", "Ничем"], correct: 0 },
        ],
      },
      {
        slug: "stalemate", title: "Пат", summary: "Когда ходить нечем — это ничья", xp: 15,
        steps: [
          { type: "theory", title: "Пат", text: "Пат — это когда игроку не шах, но сделать ход нельзя: любой ход подставит короля. Пат — это НИЧЬЯ. Будьте внимательны, когда у вас большое преимущество!", fen: "k7/8/1Q6/8/8/8/8/K7 b - - 0 1" },
          { type: "choice", question: "Ход чёрных. Что на доске?", fen: "k7/8/1Q6/8/8/8/8/K7 b - - 0 1", options: ["Мат", "Пат", "Шах"], correct: 1, explanation: "Королю не шах, но все поля a7, b7, b8 под ударом ферзя." },
          { type: "findMove", text: "Поставьте мат, а не пат!", fen: "k7/8/1K6/8/8/8/8/3Q4 w - - 0 1", solution: mateMove("k7/8/1K6/8/8/8/8/3Q4 w - - 0 1"), hint: "Без шаха будет пат. Шах нужен по 8-й горизонтали", explanation: "Ферзь d8 даёт шах, а король b6 закрывает a7 и b7." },
        ],
      },
      {
        slug: "castling", title: "Рокировка", summary: "Особый ход короля и ладьи", xp: 15,
        steps: [
          { type: "theory", title: "Рокировка", text: "Рокировка — ход короля и ладьи сразу: король идёт на два поля в сторону ладьи, ладья перепрыгивает через него. Короткая рокировка — в сторону h, длинная — в сторону a.", fen: "r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1", arrows: [{ from: "e1", to: "g1" }, { from: "e1", to: "c1" }] },
          { type: "demo", fen: "r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1", moves: ["e1g1", "e8c8"], comments: ["Белые делают короткую рокировку", "Чёрные — длинную"] },
          { type: "theory", title: "Когда нельзя", text: "Рокироваться нельзя, если король или эта ладья уже ходили, если между ними есть фигуры, если королю шах, или если король пройдёт через поле под ударом." },
          { type: "findMove", text: "Сделайте короткую рокировку (ходите королём на g1)", fen: "r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1", solution: ["e1g1"] },
          { type: "choice", question: "Чёрный слон бьёт поле f1. Можно ли сделать короткую рокировку?", fen: "4k3/8/8/8/8/8/6b1/4K2R w K - 0 1", options: ["Можно", "Нельзя"], correct: 1, explanation: "Король не может проходить через поле под ударом." },
        ],
      },
      {
        slug: "en-passant", title: "Взятие на проходе", summary: "Редкое, но важное правило пешек", xp: 15,
        steps: [
          { type: "theory", title: "Взятие на проходе", text: "Если пешка соперника прыгнула на два поля и встала рядом с вашей пешкой, вы можете взять её так, будто она пошла на одно поле. Но только сразу, следующим ходом!", fen: "4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1" },
          { type: "demo", fen: "4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1", moves: ["d7d5", "e5d6"], comments: ["Чёрная пешка прыгает на два поля и встаёт рядом", "Белая пешка берёт её «на проходе» и встаёт на d6"] },
          { type: "findMove", text: "Возьмите пешку на проходе", fen: "4k3/8/8/4Pp2/8/8/8/4K3 w - f6 0 2", solution: ["e5f6"] },
        ],
      },
      {
        slug: "promotion", title: "Превращение пешки", summary: "Пешка, дошедшая до конца, становится фигурой", xp: 15,
        steps: [
          { type: "theory", title: "Превращение", text: "Пешка, дошедшая до последней горизонтали, превращается в любую фигуру, кроме короля. Обычно выбирают ферзя.", fen: "8/1P4k1/8/8/8/8/8/4K3 w - - 0 1", arrows: [{ from: "b7", to: "b8" }] },
          { type: "playOut", text: "Проведите пешку в ферзи", fen: "8/1P4k1/8/8/8/8/8/4K3 w - - 0 1", goal: "promote", maxMoves: 3, engineLevel: 10 },
          { type: "choice", question: "В кого может превратиться пешка?", options: ["В любую фигуру, кроме короля", "Только в ферзя", "В любую фигуру"], correct: 0 },
        ],
      },
      {
        slug: "values", title: "Ценность фигур", summary: "Сколько «стоит» каждая фигура", xp: 15,
        steps: [
          { type: "theory", title: "Ценность фигур", text: "Чтобы понимать, выгоден ли размен, фигуры считают в пешках: пешка — 1, конь — 3, слон — 3, ладья — 5, ферзь — 9. Король бесценен.", fen: START },
          { type: "choice", question: "Что выгоднее отдать за ладью соперника?", options: ["Коня (3)", "Ферзя (9)"], correct: 0 },
          { type: "choice", question: "Сколько пешек стоит ферзь?", options: ["5", "9", "3"], correct: 1 },
          fromPuzzle("seed10", "Ферзь соперника без защиты. Заберите его!", { explanation: "Конь бьёт h4 — бесплатный ферзь." }),
        ],
      },
    ],
  },
  {
    slug: "first-mates", level: 1, order: 1, title: "Первые маты",
    description: "Мат в 1 ход и как поставить мат одинокому королю",
    lessons: [
      {
        slug: "mate-in-one", title: "Мат в 1 ход", summary: "Учимся видеть мат", xp: 20,
        steps: [
          { type: "theory", title: "Ищем мат", text: "Перед каждым ходом проверяйте шахи: может быть, один из них — мат. Смотрите, куда может уйти король и кто прикрывает эти поля." },
          fromPuzzle("seed02", "Мат в 1 ход", { hint: "Король окружён своими фигурами", explanation: "Спёртый мат: коню не нужно ничего прикрывать — король заперт своими фигурами." }),
          fromPuzzle("seed04", "Мат в 1 ход", { hint: "Конь f6 прикрывает g8 и h7", explanation: "Арабский мат: ладья даёт шах, конь её защищает и держит g8." }),
          fromPuzzle("seed09", "Мат в 1 ход", { hint: "Ладья f8 защищена только королём" }),
          fromPuzzle("seed12", "Ход чёрных. Мат в 1 ход", { hint: "Белый король открыт по диагонали e1–h4", explanation: "Это «дурацкий мат» — самый быстрый мат в шахматах." }),
        ],
      },
      {
        slug: "back-rank", title: "Мат по последней горизонтали", summary: "Король заперт своими пешками", xp: 20,
        steps: [
          { type: "theory", title: "Слабая последняя горизонталь", text: "Король после рокировки часто заперт своими пешками f, g, h. Если последнюю горизонталь никто не защищает, ладья или ферзь ставят мат. Поэтому опытные игроки делают «форточку» — ход пешкой h или g.", fen: PUZZLES.get("seed01").fen },
          { type: "placePiece", text: "Поставьте белую ладью так, чтобы был мат", fen: "6k1/5ppp/8/8/8/8/8/6K1 w - - 0 1", piece: "wR", squares: mateSquares("6k1/5ppp/8/8/8/8/8/6K1 w - - 0 1", "wR") },
          fromPuzzle("seed01", "Мат в 2 хода", { hint: "Начните с шаха по 8-й горизонтали", explanation: "Чёрные закрылись ладьёй, но её можно взять — и это мат." }),
          { type: "choice", question: "Как защититься от мата по последней горизонтали?", options: ["Сделать «форточку» пешкой", "Поставить короля в угол", "Никак"], correct: 0 },
        ],
      },
      {
        slug: "two-rooks", title: "Линейный мат", summary: "Мат двумя ладьями одинокому королю", xp: 25,
        steps: [
          { type: "theory", title: "Лесенка", text: "Две ладьи ставят мат без помощи короля. Одна ладья отрезает королю горизонталь, вторая даёт шах на соседней. Так, «лесенкой», король оттесняется к краю доски.", fen: "8/8/3k4/8/8/8/R7/1R4K1 w - - 0 1" },
          { type: "demo", fen: "8/8/8/4k3/1R6/8/8/R5K1 w - - 0 1", moves: ["a1a5", "e5e6", "b4b6", "e6e7", "a5a7", "e7e8", "b6b8"], comments: ["Ладья b4 держит 4-ю горизонталь, ладья a5 даёт шах", "Королю остаётся только вверх", "Шах по 6-й, 5-я уже под контролем", "", "Шах по 7-й", "Король на краю доски", "Мат! Ладьи далеко от короля — взять их он не может"] },
          { type: "playOut", text: "Поставьте мат двумя ладьями", fen: "8/8/3k4/8/8/8/R7/1R4K1 w - - 0 1", goal: "mate", maxMoves: 12, engineLevel: 10 },
        ],
      },
      {
        slug: "queen-mate", title: "Мат ферзём и королём", summary: "Главный мат, который нужно знать", xp: 25,
        steps: [
          { type: "theory", title: "Ферзь + король", text: "Ферзь один мат не поставит — нужна помощь короля. Сначала ферзём ходом коня от короля соперника оттесните его к краю. Потом подведите своего короля и поставьте мат. Осторожно с патом!" , fen: "8/8/8/4k3/8/8/8/1Q2K3 w - - 0 1" },
          { type: "findMove", text: "Мат в 1 ход", fen: "k7/8/1K6/8/8/8/7Q/8 w - - 0 1", solution: mateMove("k7/8/1K6/8/8/8/7Q/8 w - - 0 1"), hint: "Король уже помогает — нужен только шах" },
          { type: "playOut", text: "Поставьте мат ферзём и королём", fen: "8/8/8/4k3/8/8/8/1Q2K3 w - - 0 1", goal: "mate", maxMoves: 20, engineLevel: 10 },
        ],
      },
    ],
  },
  {
    slug: "safety", level: 1, order: 2, title: "Не зевай",
    description: "Висящие фигуры и принципы дебюта",
    lessons: [
      {
        slug: "hanging", title: "Висящие фигуры", summary: "Перед ходом проверь: что под ударом?", xp: 20,
        steps: [
          { type: "theory", title: "Висящая фигура", text: "Висящая фигура — та, которую соперник может взять бесплатно: она под ударом и не защищена. Перед каждым ходом задавайте два вопроса: что напало соперник? что я оставляю без защиты?" },
          fromPuzzle("seed10", "Заберите висящую фигуру"),
          fromPuzzle("seed07", "Найдите ход, который выигрывает ферзя", { hint: "Слон уходит — и открывает ладью" }),
          fromPuzzle("seed06", "Найдите выигрыш ферзя", { hint: "Конь может напасть на две фигуры сразу", explanation: "Вилка: шах королю и нападение на ферзя." }),
        ],
      },
      {
        slug: "opening-principles", title: "Принципы дебюта", summary: "Центр, развитие, безопасность короля", xp: 20,
        steps: [
          { type: "theory", title: "Три правила дебюта", text: "1) Займите центр пешками (e4, d4). 2) Быстро выведите коней и слонов. 3) Сделайте рокировку. Не ходите одной фигурой много раз и не выводите ферзя рано.", fen: START, highlights: ["d4", "e4", "d5", "e5"] },
          { type: "demo", fen: START, moves: ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "f8c5", "e1g1"], comments: ["Занимаем центр", "", "Развиваем коня с нападением на e5", "", "Слон смотрит на f7", "", "Рокировка: король в безопасности"] },
          { type: "choice", question: "Какой первый ход лучше?", fen: START, options: ["e2–e4", "h2–h4", "a2–a3"], correct: 0, explanation: "e4 занимает центр и открывает дорогу ферзю и слону." },
          { type: "choice", question: "Почему не стоит рано выводить ферзя?", options: ["Его будут гонять, и вы потеряете время", "Ферзём нельзя ходить в дебюте"], correct: 0 },
        ],
      },
    ],
  },
];

/** Позиция после партии (для иллюстраций) */
function after(pgn) {
  const c = new Chess();
  c.loadPgn(pgn);
  return c.fen();
}

function mateMove(fen) {
  const c = new Chess(fen);
  const mates = c.moves({ verbose: true }).filter((m) => { const t = new Chess(fen); t.move(m); return t.isCheckmate(); });
  if (mates.length === 0) throw new Error(`Нет мата в ${fen}`);
  return [mates[0].from + mates[0].to + (mates[0].promotion ?? "")];
}

// Порядок уроков внутри курса — по месту в массиве
for (const c of courses) c.lessons.forEach((l, i) => (l.order = i + 1));
writeFileSync(join(__dirname, "lessons.json"), JSON.stringify({ courses }, null, 2) + "\n");
console.log(`Курсов: ${courses.length}, уроков: ${courses.reduce((n, c) => n + c.lessons.length, 0)}`);
