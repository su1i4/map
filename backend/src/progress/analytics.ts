import { Chess } from 'chess.js';

export type GamePhase = 'opening' | 'middlegame' | 'endgame';
export const PHASES: GamePhase[] = ['opening', 'middlegame', 'endgame'];

/** Дебют — первые 10 полных ходов (пока не начался эндшпиль). */
const OPENING_PLIES = 20;
/** Эндшпиль: у обеих сторон вместе фигур (без пешек и королей) не больше чем на 26 очков. */
const ENDGAME_MATERIAL = 26;
const VALUE: Record<string, number> = { q: 9, r: 5, b: 3, n: 3 };

export function pieceMaterial(chess: Chess): number {
  let sum = 0;
  for (const row of chess.board()) {
    for (const sq of row) if (sq) sum += VALUE[sq.type] ?? 0;
  }
  return sum;
}

export function phaseOf(material: number, plyIndex: number): GamePhase {
  if (material <= ENDGAME_MATERIAL) return 'endgame';
  if (plyIndex < OPENING_PLIES) return 'opening';
  return 'middlegame';
}

/** Шансы на победу 0..100 по формуле Lichess (оценка в сантипешках с точки зрения ходящего). */
export function winChance(cp: number): number {
  const c = Math.max(-1000, Math.min(1000, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);
}

export function moveAccuracy(winBefore: number, winAfter: number): number {
  const drop = Math.max(0, winBefore - winAfter);
  return Math.max(
    0,
    Math.min(100, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669),
  );
}

export interface ReviewedGame {
  initialFen: string;
  moves: string[];
  userColor: 'w' | 'b';
  classes: string[];
  /** Оценка после каждого хода, сантипешки с точки зрения белых */
  evals: number[];
}

export interface PhaseStat {
  phase: GamePhase;
  moves: number;
  accuracy: number | null;
  mistakes: number;
  blunders: number;
}

/**
 * Точность пользователя по стадиям партии.
 * Первый ход партии пропускаем: оценки позиции до него в разборе нет.
 */
export function phaseStats(games: ReviewedGame[]): PhaseStat[] {
  const acc: Record<
    GamePhase,
    { sum: number; n: number; mistakes: number; blunders: number }
  > = {
    opening: { sum: 0, n: 0, mistakes: 0, blunders: 0 },
    middlegame: { sum: 0, n: 0, mistakes: 0, blunders: 0 },
    endgame: { sum: 0, n: 0, mistakes: 0, blunders: 0 },
  };
  for (const g of games) {
    if (g.evals.length !== g.moves.length) continue;
    let chess: Chess;
    try {
      chess = new Chess(g.initialFen);
    } catch {
      continue;
    }
    for (let i = 0; i < g.moves.length; i++) {
      const mover = chess.turn();
      const phase = phaseOf(pieceMaterial(chess), i);
      const uci = g.moves[i];
      try {
        chess.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci[4],
        });
      } catch {
        break;
      }
      if (mover !== g.userColor) continue;
      const cls = g.classes[i];
      if (cls === 'mistake') acc[phase].mistakes++;
      if (cls === 'blunder') acc[phase].blunders++;
      if (i === 0) continue;
      const sign = mover === 'w' ? 1 : -1;
      const before = winChance(g.evals[i - 1] * sign);
      const after = winChance(g.evals[i] * sign);
      acc[phase].sum += cls === 'best' ? 100 : moveAccuracy(before, after);
      acc[phase].n++;
    }
  }
  return PHASES.map((phase) => ({
    phase,
    moves: acc[phase].n,
    accuracy: acc[phase].n
      ? Math.round((acc[phase].sum / acc[phase].n) * 10) / 10
      : null,
    mistakes: acc[phase].mistakes,
    blunders: acc[phase].blunders,
  }));
}

/** Группы навыков для «карты навыков» (по темам задач Lichess). */
export const SKILL_GROUPS: { key: string; title: string; themes: string[] }[] =
  [
    {
      key: 'mate',
      title: 'Матовые атаки',
      themes: [
        'mate',
        'mateIn1',
        'mateIn2',
        'mateIn3',
        'mateIn4',
        'mateIn5',
        'backRankMate',
        'smotheredMate',
        'anastasiaMate',
        'arabianMate',
        'bodenMate',
        'doubleBishopMate',
        'dovetailMate',
        'hookMate',
        'killBoxMate',
        'vukovicMate',
      ],
    },
    {
      key: 'tactics',
      title: 'Тактика',
      themes: [
        'fork',
        'pin',
        'skewer',
        'discoveredAttack',
        'doubleCheck',
        'deflection',
        'attraction',
        'interference',
        'clearance',
        'xRayAttack',
        'intermezzo',
        'capturingDefender',
        'hangingPiece',
        'trappedPiece',
        'sacrifice',
      ],
    },
    {
      key: 'attack',
      title: 'Атака на короля',
      themes: [
        'kingsideAttack',
        'queensideAttack',
        'attackingF2F7',
        'exposedKing',
      ],
    },
    {
      key: 'defense',
      title: 'Защита и спокойные ходы',
      themes: ['defensiveMove', 'quietMove', 'zugzwang', 'equality'],
    },
    { key: 'opening', title: 'Дебют', themes: ['opening'] },
    { key: 'middlegame', title: 'Миттельшпиль', themes: ['middlegame'] },
    {
      key: 'endgame',
      title: 'Эндшпиль',
      themes: [
        'endgame',
        'pawnEndgame',
        'rookEndgame',
        'bishopEndgame',
        'knightEndgame',
        'queenEndgame',
        'queenRookEndgame',
        'promotion',
        'underPromotion',
        'advancedPawn',
      ],
    },
  ];

export interface ThemeStat {
  theme: string;
  attempts: number;
  solved: number;
}

export function skillMap(byTheme: ThemeStat[]) {
  const map = new Map(byTheme.map((t) => [t.theme, t]));
  return SKILL_GROUPS.map((g) => {
    let attempts = 0;
    let solved = 0;
    for (const th of g.themes) {
      const s = map.get(th);
      if (s) {
        attempts += s.attempts;
        solved += s.solved;
      }
    }
    return {
      key: g.key,
      title: g.title,
      attempts,
      solved,
      percent: attempts ? Math.round((solved / attempts) * 100) : null,
    };
  });
}

/** Уровень игрока по XP: на уровень n+1 нужно 50·n·(n+1)/2 опыта. */
export function xpLevel(xp: number): {
  level: number;
  current: number;
  next: number;
} {
  let level = 1;
  while ((50 * (level * (level + 1))) / 2 <= xp) level++;
  const floor = (50 * ((level - 1) * level)) / 2;
  const ceil = (50 * (level * (level + 1))) / 2;
  return { level, current: xp - floor, next: ceil - floor };
}
