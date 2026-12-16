import {
  gradeAnswers,
  isCorrect,
  StepValidationError,
  validateSteps,
} from './steps';

const MATE1 = '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1';

describe('шаги урока: проверка', () => {
  it('корректный урок проходит и нормализуется', () => {
    const steps = validateSteps([
      {
        type: 'theory',
        text: '  Привет  ',
        fen: MATE1,
        arrows: [{ from: 'a1', to: 'a8' }],
      },
      { type: 'findMove', text: 'Мат в 1', fen: MATE1, solution: ['a1a8'] },
      {
        type: 'choice',
        question: 'Сколько клеток?',
        options: ['32', '64'],
        correct: 1,
      },
      {
        type: 'clickSquares',
        text: 'Куда ходит ладья?',
        fen: MATE1,
        squares: ['a2', 'a2', 'a3'],
      },
      {
        type: 'placePiece',
        text: 'Поставь ферзя',
        fen: '8/8/8/8/8/8/8/8 w - - 0 1',
        piece: 'wQ',
        squares: ['d4'],
      },
      {
        type: 'playOut',
        text: 'Поставь мат',
        fen: MATE1,
        goal: 'mate',
        maxMoves: 3,
        engineLevel: 1,
      },
      { type: 'demo', fen: MATE1, moves: ['a1a8'], comments: ['Мат!'] },
    ]);
    expect(steps[0]).toMatchObject({ text: 'Привет' });
    expect((steps[3] as { squares: string[] }).squares).toEqual(['a2', 'a3']);
  });

  it.each([
    [[], -1],
    [[{ type: 'nope', text: 'x' }], 0],
    [
      [
        { type: 'theory', text: 'ok' },
        { type: 'findMove', text: 't', fen: MATE1, solution: ['a1a9'] },
      ],
      1,
    ],
    [
      [{ type: 'findMove', text: 't', fen: MATE1, solution: ['a1a2', 'g8f8'] }],
      0,
    ], // заканчивается ответом
    [[{ type: 'demo', fen: MATE1, moves: ['e2e4'] }], 0], // нелегальный ход
    [[{ type: 'choice', question: 'q', options: ['a', 'b'], correct: 5 }], 0],
    [
      [
        {
          type: 'placePiece',
          text: 't',
          fen: MATE1,
          piece: 'wQ',
          squares: ['a1'],
        },
      ],
      0,
    ], // поле занято
    [[{ type: 'theory', text: 'x', fen: '8/8/8/8/8/8/8/8 w - - 0 1' }], 0], // без королей нельзя
  ])('ошибка в шаге %#', (steps, index) => {
    try {
      validateSteps(steps);
      throw new Error('должно было упасть');
    } catch (e) {
      expect(e).toBeInstanceOf(StepValidationError);
      expect((e as StepValidationError).stepIndex).toBe(index);
    }
  });
});

describe('шаги урока: оценка ответов', () => {
  const steps = validateSteps([
    { type: 'theory', text: 'Теория' },
    { type: 'findMove', text: 'Мат в 1', fen: MATE1, solution: ['a1a8'] },
    { type: 'choice', question: 'q', options: ['a', 'b'], correct: 1 },
    { type: 'clickSquares', text: 't', fen: MATE1, squares: ['a2', 'a3'] },
    {
      type: 'placePiece',
      text: 't',
      fen: '8/8/8/8/8/8/8/8 w - - 0 1',
      piece: 'wQ',
      squares: ['d4', 'e4'],
    },
  ]);

  it('все верно', () => {
    const r = gradeAnswers(steps, [
      null,
      { moves: ['a1a8'] },
      { option: 1 },
      { squares: ['a3', 'a2'] },
      { square: 'e4' },
    ]);
    expect(r).toEqual({
      correct: 4,
      total: 4,
      perStep: [null, true, true, true, true],
    });
  });

  it('ошибки и мусор', () => {
    const r = gradeAnswers(steps, [
      null,
      { moves: ['a1a2'] },
      { option: 0 },
      { squares: ['a2'] },
      'хак',
    ]);
    expect(r.correct).toBe(0);
    expect(gradeAnswers(steps, []).correct).toBe(0);
  });

  it('findMove: альтернативный мат засчитывается', () => {
    // две ладьи, мат и с a8, и с b8
    const [s] = validateSteps([
      {
        type: 'findMove',
        text: 't',
        fen: '6k1/5ppp/8/8/8/8/5PPP/RR4K1 w - - 0 1',
        solution: ['a1a8'],
      },
    ]);
    expect(isCorrect(s, { moves: ['b1b8'] })).toBe(true);
    expect(isCorrect(s, { moves: ['b1b7'] })).toBe(false);
  });

  it('playOut: мат должен поставить ученик, ходы легальны', () => {
    const [s] = validateSteps([
      {
        type: 'playOut',
        text: 't',
        fen: MATE1,
        goal: 'mate',
        maxMoves: 2,
        engineLevel: 1,
      },
    ]);
    expect(isCorrect(s, { moves: ['a1a8'] })).toBe(true);
    expect(isCorrect(s, { moves: ['a1a7', 'g8f8'] })).toBe(false);
    expect(isCorrect(s, { moves: ['a1a9'] })).toBe(false);
  });

  it('playOut: превращение', () => {
    const [s] = validateSteps([
      {
        type: 'playOut',
        text: 't',
        fen: '8/1P4k1/8/8/8/8/8/4K3 w - - 0 1',
        goal: 'promote',
        maxMoves: 2,
        engineLevel: 1,
      },
    ]);
    expect(isCorrect(s, { moves: ['b7b8q'] })).toBe(true);
    expect(isCorrect(s, { moves: ['e1e2'] })).toBe(false);
  });
});
