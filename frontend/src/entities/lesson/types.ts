export interface Arrow {
  from: string;
  to: string;
}

export type LessonStep =
  | { type: "theory"; title?: string; text: string; fen?: string; arrows?: Arrow[]; highlights?: string[] }
  | { type: "demo"; text?: string; fen: string; moves: string[]; comments?: string[] }
  | { type: "findMove"; text: string; fen: string; solution: string[]; hint?: string; explanation?: string }
  | { type: "choice"; question: string; fen?: string; options: string[]; correct: number; explanation?: string }
  | { type: "clickSquares"; text: string; fen: string; squares: string[]; explanation?: string }
  | { type: "placePiece"; text: string; fen: string; piece: string; squares: string[]; explanation?: string }
  | { type: "playOut"; text: string; fen: string; goal: "mate" | "promote"; maxMoves: number; engineLevel: number };

export type StepType = LessonStep["type"];

export type StepAnswer =
  | null
  | { moves: string[] }
  | { option: number }
  | { squares: string[] }
  | { square: string };

export const INTERACTIVE: StepType[] = ["findMove", "choice", "clickSquares", "placePiece", "playOut"];

export const STEP_TYPE_NAMES: Record<StepType, string> = {
  theory: "Теория",
  demo: "Демонстрация",
  findMove: "Найди ход",
  choice: "Вопрос с вариантами",
  clickSquares: "Отметь поля",
  placePiece: "Поставь фигуру",
  playOut: "Доиграй против движка",
};

export type LessonStatus = "locked" | "available" | "in_progress" | "completed";

export interface LearnMap {
  xp: number;
  /** У пользователя есть Premium (или он из персонала) */
  premium: boolean;
  levels: {
    level: number;
    title: string;
    courses: {
      id: string;
      slug: string;
      title: string;
      description: string;
      premium: boolean;
      lessons: {
        id: string;
        slug: string;
        title: string;
        summary: string;
        xp: number;
        steps: number;
        status: LessonStatus;
        bestScore: number;
      }[];
    }[];
  }[];
}

export interface LessonData {
  id: string;
  slug: string;
  title: string;
  summary: string;
  xp: number;
  steps: LessonStep[];
  course: { slug: string; title: string; level: number };
  progress: { status: LessonStatus; stepIndex: number; bestScore: number };
  nextLesson: { slug: string; title: string } | null;
}

export interface CompleteResult {
  passed: boolean;
  score: number;
  correct: number;
  total: number;
  perStep: (boolean | null)[];
  xpGained: number;
  xp: number;
}

export interface AdminCourse {
  id: string;
  slug: string;
  level: number;
  order: number;
  title: string;
  description: string;
  published: boolean;
  premium: boolean;
  lessons: { id: string; slug: string; order: number; title: string; published: boolean; steps: number; updatedAt: string }[];
}

export interface AdminLesson {
  id: string;
  courseId: string;
  slug: string;
  order: number;
  title: string;
  summary: string;
  xp: number;
  published: boolean;
  steps: LessonStep[];
}
