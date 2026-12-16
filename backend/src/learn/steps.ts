import { Chess } from 'chess.js';
import { validatePosition } from '../chess/chess-utils';

/**
 * Шаги урока. Хранятся в lessons.steps (jsonb), проверяются при сохранении (validateSteps)
 * и при завершении урока (gradeAnswers) — оценку считает сервер, а не браузер.
 */
export interface Arrow {
  from: string;
  to: string;
}

export type LessonStep =
  | {
      type: 'theory';
      title?: string;
      text: string;
      fen?: string;
      arrows?: Arrow[];
      highlights?: string[];
    }
  | {
      type: 'demo';
      text?: string;
      fen: string;
      moves: string[];
      comments?: string[];
    }
  | {
      type: 'findMove';
      text: string;
      fen: string;
      /** Ходы решающего и ответы соперника по очереди: [ход, ответ, ход, …] */
      solution: string[];
      hint?: string;
      explanation?: string;
    }
  | {
      type: 'choice';
      question: string;
      fen?: string;
      options: string[];
      correct: number;
      explanation?: string;
    }
  | {
      type: 'clickSquares';
      text: string;
      fen: string;
      squares: string[];
      explanation?: string;
    }
  | {
      type: 'placePiece';
      text: string;
      fen: string;
      piece: string;
      squares: string[];
      explanation?: string;
    }
  | {
      type: 'playOut';
      text: string;
      fen: string;
      goal: 'mate' | 'promote';
      maxMoves: number;
      engineLevel: number;
    };

export type StepAnswer =
  | null
  | { moves: string[] } // findMove — ходы решающего; playOut — вся партия
  | { option: number }
  | { squares: string[] }
  | { square: string };

export const INTERACTIVE = new Set([
  'findMove',
  'choice',
  'clickSquares',
  'placePiece',
  'playOut',
]);

const SQUARE = /^[a-h][1-8]$/;
const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
const PIECE = /^[wb][KQRBNP]$/;
const MAX_TEXT = 2000;

export class StepValidationError extends Error {
  constructor(
    readonly stepIndex: number,
    message: string,
  ) {
    super(message);
  }
}

/** Полная проверка шагов урока. Бросает StepValidationError с номером шага. */
export function validateSteps(raw: unknown): LessonStep[] {
  if (!Array.isArray(raw))
    throw new StepValidationError(-1, 'steps должен быть массивом');
  if (raw.length === 0 || raw.length > 40)
    throw new StepValidationError(-1, 'В уроке должно быть от 1 до 40 шагов');
  return raw.map((s, i) => {
    try {
      return validateStep(s);
    } catch (e) {
      throw new StepValidationError(
        i,
        e instanceof Error ? e.message : String(e),
      );
    }
  });
}

function validateStep(s: unknown): LessonStep {
  if (!s || typeof s !== 'object') throw new Error('Шаг должен быть объектом');
  const o = s as Record<string, unknown>;
  switch (o.type) {
    case 'theory': {
      const step: LessonStep = { type: 'theory', text: text(o.text, 'text') };
      if (o.title !== undefined) step.title = text(o.title, 'title', 120);
      if (o.fen !== undefined) step.fen = fen(o.fen);
      if (o.arrows !== undefined) step.arrows = arrows(o.arrows);
      if (o.highlights !== undefined)
        step.highlights = squares(o.highlights, true);
      return step;
    }
    case 'demo': {
      const f = fen(o.fen);
      const moves = uciList(o.moves, 1, 30);
      playAll(f, moves);
      const step: LessonStep = { type: 'demo', fen: f, moves };
      if (o.text !== undefined) step.text = text(o.text, 'text');
      if (o.comments !== undefined) {
        if (!Array.isArray(o.comments) || o.comments.length > moves.length) {
          throw new Error('comments: не больше одного комментария на ход');
        }
        step.comments = o.comments.map((c) =>
          c === '' ? '' : text(c, 'comments', 300),
        );
      }
      return step;
    }
    case 'findMove': {
      const f = fen(o.fen);
      const solution = uciList(o.solution, 1, 15);
      if (solution.length % 2 === 0)
        throw new Error('solution должен заканчиваться ходом ученика');
      playAll(f, solution);
      const step: LessonStep = {
        type: 'findMove',
        text: text(o.text, 'text'),
        fen: f,
        solution,
      };
      if (o.hint !== undefined) step.hint = text(o.hint, 'hint', 300);
      if (o.explanation !== undefined)
        step.explanation = text(o.explanation, 'explanation', 600);
      return step;
    }
    case 'choice': {
      if (
        !Array.isArray(o.options) ||
        o.options.length < 2 ||
        o.options.length > 6
      ) {
        throw new Error('options: от 2 до 6 вариантов');
      }
      const options = o.options.map((x) => text(x, 'options', 200));
      if (
        !Number.isInteger(o.correct) ||
        (o.correct as number) < 0 ||
        (o.correct as number) >= options.length
      ) {
        throw new Error('correct: номер правильного варианта');
      }
      const step: LessonStep = {
        type: 'choice',
        question: text(o.question, 'question', 400),
        options,
        correct: o.correct as number,
      };
      if (o.fen !== undefined) step.fen = fen(o.fen);
      if (o.explanation !== undefined)
        step.explanation = text(o.explanation, 'explanation', 600);
      return step;
    }
    case 'clickSquares': {
      const step: LessonStep = {
        type: 'clickSquares',
        text: text(o.text, 'text'),
        fen: fen(o.fen),
        squares: squares(o.squares, false),
      };
      if (o.explanation !== undefined)
        step.explanation = text(o.explanation, 'explanation', 600);
      return step;
    }
    case 'placePiece': {
      if (typeof o.piece !== 'string' || !PIECE.test(o.piece))
        throw new Error('piece: например wQ или bN');
      const f = fen(o.fen, false);
      const sq = squares(o.squares, false);
      const occupied = occupiedSquares(f);
      for (const s2 of sq) {
        if (occupied.has(s2)) throw new Error(`Поле ${s2} занято`);
      }
      const step: LessonStep = {
        type: 'placePiece',
        text: text(o.text, 'text'),
        fen: f,
        piece: o.piece,
        squares: sq,
      };
      if (o.explanation !== undefined)
        step.explanation = text(o.explanation, 'explanation', 600);
      return step;
    }
    case 'playOut': {
      const f = fen(o.fen);
      if (o.goal !== 'mate' && o.goal !== 'promote')
        throw new Error('goal: mate или promote');
      if (
        !Number.isInteger(o.maxMoves) ||
        (o.maxMoves as number) < 1 ||
        (o.maxMoves as number) > 60
      ) {
        throw new Error('maxMoves: от 1 до 60');
      }
      if (
        !Number.isInteger(o.engineLevel) ||
        (o.engineLevel as number) < 1 ||
        (o.engineLevel as number) > 10
      ) {
        throw new Error('engineLevel: от 1 до 10');
      }
      return {
        type: 'playOut',
        text: text(o.text, 'text'),
        fen: f,
        goal: o.goal,
        maxMoves: o.maxMoves as number,
        engineLevel: o.engineLevel as number,
      };
    }
    default:
      throw new Error(`Неизвестный тип шага: ${String(o.type)}`);
  }
}

/**
 * Оценка ответов. Возвращает, какие интерактивные шаги решены верно.
 * Ответ должен быть у каждого интерактивного шага (null засчитывается как ошибка).
 */
export function gradeAnswers(
  steps: LessonStep[],
  answers: unknown[],
): { correct: number; total: number; perStep: (boolean | null)[] } {
  let correct = 0;
  let total = 0;
  const perStep = steps.map((step, i) => {
    if (!INTERACTIVE.has(step.type)) return null;
    total++;
    const ok = isCorrect(step, answers[i]);
    if (ok) correct++;
    return ok;
  });
  return { correct, total, perStep };
}

export function isCorrect(step: LessonStep, answer: unknown): boolean {
  if (!answer || typeof answer !== 'object') return false;
  const a = answer as Record<string, unknown>;
  try {
    switch (step.type) {
      case 'findMove': {
        const moves = a.moves;
        if (!Array.isArray(moves)) return false;
        const solverMoves = step.solution.filter((_, i) => i % 2 === 0);
        if (moves.length !== solverMoves.length) {
          // досрочный мат альтернативным ходом
          return isAlternativeMate(step, moves);
        }
        return (
          moves.every((m, i) => m === solverMoves[i]) ||
          isAlternativeMate(step, moves)
        );
      }
      case 'choice':
        return a.option === step.correct;
      case 'clickSquares': {
        const sq = a.squares;
        if (!Array.isArray(sq)) return false;
        const given = new Set(sq);
        return (
          given.size === step.squares.length &&
          step.squares.every((s) => given.has(s))
        );
      }
      case 'placePiece':
        return typeof a.square === 'string' && step.squares.includes(a.square);
      case 'playOut': {
        const moves = a.moves;
        if (!Array.isArray(moves) || moves.length > step.maxMoves * 2)
          return false;
        const chess = new Chess(step.fen);
        const solver = chess.turn();
        let promoted = false;
        for (const m of moves) {
          if (typeof m !== 'string' || !UCI.test(m)) return false;
          const mv = chess.move({
            from: m.slice(0, 2),
            to: m.slice(2, 4),
            promotion: m[4],
          });
          if (mv.promotion && mv.color === solver) promoted = true;
        }
        if (step.goal === 'mate')
          return chess.isCheckmate() && chess.turn() !== solver;
        return promoted;
      }
      default:
        return false;
    }
  } catch {
    return false;
  }
}

/** Ученик поставил мат раньше/другим путём — засчитываем, как в задачах. */
function isAlternativeMate(
  step: Extract<LessonStep, { type: 'findMove' }>,
  moves: unknown[],
): boolean {
  const chess = new Chess(step.fen);
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    if (typeof m !== 'string' || !UCI.test(m)) return false;
    chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
    if (chess.isCheckmate()) return i === moves.length - 1;
    const reply = step.solution[i * 2 + 1];
    if (!reply) return false;
    chess.move({
      from: reply.slice(0, 2),
      to: reply.slice(2, 4),
      promotion: reply[4],
    });
  }
  return false;
}

// ───────── помощники ─────────

function text(v: unknown, field: string, max = MAX_TEXT): string {
  if (typeof v !== 'string' || !v.trim())
    throw new Error(`${field}: пустой текст`);
  if (v.length > max) throw new Error(`${field}: не длиннее ${max} символов`);
  return v.trim();
}

/**
 * strict=false — для расстановочных шагов, где позиция может быть «учебной»
 * (например, один ферзь на доске без королей): проверяем только формат.
 */
function fen(v: unknown, strict = true): string {
  if (typeof v !== 'string') throw new Error('fen: строка');
  if (!strict) {
    if (
      !/^([1-8pnbrqkPNBRQK]{1,8}\/){7}[1-8pnbrqkPNBRQK]{1,8} [wb] (-|[KQkq]{1,4}) (-|[a-h][36]) \d+ \d+$/.test(
        v.trim(),
      )
    ) {
      throw new Error('fen: неверный формат');
    }
    return v.trim();
  }
  const r = validatePosition(v);
  if (!r.ok) throw new Error(`fen: ${r.error}`);
  return r.fen;
}

/** Занятые поля по FEN (работает и для «учебных» позиций без королей). */
export function occupiedSquares(f: string): Set<string> {
  const out = new Set<string>();
  f.split(' ')[0]
    .split('/')
    .forEach((row, r) => {
      let file = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) file += Number(ch);
        else out.add(`${'abcdefgh'[file++]}${8 - r}`);
      }
    });
  return out;
}

function squares(v: unknown, allowEmpty: boolean): string[] {
  if (!Array.isArray(v)) throw new Error('squares: массив полей');
  if (!allowEmpty && v.length === 0)
    throw new Error('squares: хотя бы одно поле');
  if (v.length > 64) throw new Error('squares: слишком много полей');
  const out = v.map((s) => {
    if (typeof s !== 'string' || !SQUARE.test(s))
      throw new Error(`Неверное поле: ${String(s)}`);
    return s;
  });
  return [...new Set(out)];
}

function arrows(v: unknown): Arrow[] {
  if (!Array.isArray(v) || v.length > 10)
    throw new Error('arrows: до 10 стрелок');
  return v.map((a) => {
    const o = a as Record<string, unknown>;
    if (
      typeof o?.from !== 'string' ||
      typeof o?.to !== 'string' ||
      !SQUARE.test(o.from) ||
      !SQUARE.test(o.to)
    ) {
      throw new Error('arrows: {from, to}');
    }
    return { from: o.from, to: o.to };
  });
}

function uciList(v: unknown, min: number, max: number): string[] {
  if (!Array.isArray(v) || v.length < min || v.length > max)
    throw new Error(`Ходов должно быть от ${min} до ${max}`);
  return v.map((m) => {
    if (typeof m !== 'string' || !UCI.test(m))
      throw new Error(`Неверный ход: ${String(m)}`);
    return m;
  });
}

function playAll(f: string, moves: string[]): void {
  const chess = new Chess(f);
  moves.forEach((m, i) => {
    try {
      chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
    } catch {
      throw new Error(`Ход ${i + 1} (${m}) нелегален`);
    }
  });
}
