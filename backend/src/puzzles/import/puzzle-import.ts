import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { createZstdDecompress } from 'node:zlib';
import { Chess } from 'chess.js';
import { DataSource } from 'typeorm';
import { validatePosition } from '../../chess/chess-utils';
import { playUci } from '../puzzles.service';

/** Колонки файла lichess_db_puzzle.csv (https://database.lichess.org/#puzzles) */
const COLUMNS = [
  'PuzzleId',
  'FEN',
  'Moves',
  'Rating',
  'RatingDeviation',
  'Popularity',
  'NbPlays',
  'Themes',
  'GameUrl',
  'OpeningTags',
] as const;

export interface ImportOptions {
  minPopularity: number;
  minPlays: number;
  limit: number | null;
  source: 'lichess' | 'seed';
  batchSize: number;
  dryRun: boolean;
  onProgress?: (stats: ImportStats) => void;
}

export interface ImportStats {
  read: number;
  imported: number;
  skippedInvalid: number;
  skippedFiltered: number;
}

export interface PuzzleRow {
  id: string;
  fen: string;
  moves: string[];
  rating: number;
  ratingDeviation: number;
  popularity: number;
  nbPlays: number;
  themes: string[];
  openingTags: string[];
  gameUrl: string | null;
  source: 'lichess' | 'seed';
}

/** Разбор одной строки CSV (с поддержкой кавычек). */
export function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

const ID_RE = /^[A-Za-z0-9]{1,16}$/;
const THEME_RE = /^[A-Za-z0-9]{1,40}$/;
const UCI_RE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

/** Строка CSV → задача. null — строка битая (позиция или ходы некорректны). */
export function toPuzzleRow(
  cells: string[],
  source: 'lichess' | 'seed',
): PuzzleRow | null {
  if (cells.length < 8) return null;
  const [
    id,
    fen,
    movesRaw,
    rating,
    rd,
    popularity,
    plays,
    themesRaw,
    gameUrl,
    openingRaw,
  ] = cells;
  if (!ID_RE.test(id)) return null;
  const moves = movesRaw.trim().split(/\s+/);
  // подводка + пары «ход решающего/ответ», последним ходит решающий → чётное число
  if (moves.length < 2 || moves.length % 2 !== 0 || moves.length > 40)
    return null;
  if (!moves.every((m) => UCI_RE.test(m))) return null;
  const checked = validatePosition(fen);
  if (!checked.ok) return null;
  try {
    const chess = new Chess(checked.fen);
    for (const m of moves) playUci(chess, m);
  } catch {
    return null;
  }
  const num = (s: string | undefined, def: number) => {
    const n = Number.parseInt(s ?? '', 10);
    return Number.isFinite(n) ? n : def;
  };
  const r = num(rating, NaN);
  if (!Number.isFinite(r) || r < 100 || r > 4000) return null;
  return {
    id,
    fen: checked.fen,
    moves,
    rating: r,
    ratingDeviation: num(rd, 80),
    popularity: num(popularity, 0),
    nbPlays: num(plays, 0),
    themes: (themesRaw ?? '').split(/\s+/).filter((t) => THEME_RE.test(t)),
    openingTags: (openingRaw ?? '')
      .split(/\s+/)
      .filter((t) => /^[A-Za-z0-9_-]{1,80}$/.test(t)),
    gameUrl:
      gameUrl && /^https:\/\/lichess\.org\//.test(gameUrl)
        ? gameUrl.slice(0, 255)
        : null,
    source,
  };
}

export function openPuzzleFile(path: string): Readable {
  const raw = createReadStream(path);
  return path.endsWith('.zst') ? raw.pipe(createZstdDecompress()) : raw;
}

export async function importPuzzles(
  dataSource: DataSource,
  input: Readable,
  opts: ImportOptions,
): Promise<ImportStats> {
  const stats: ImportStats = {
    read: 0,
    imported: 0,
    skippedInvalid: 0,
    skippedFiltered: 0,
  };
  const rl = createInterface({ input, crlfDelay: Infinity });
  let batch: PuzzleRow[] = [];
  let header = true;

  const flush = async () => {
    if (batch.length === 0) return;
    if (!opts.dryRun) await upsert(dataSource, batch);
    stats.imported += batch.length;
    batch = [];
    opts.onProgress?.(stats);
  };

  for await (const line of rl) {
    if (!line.trim()) continue;
    if (header) {
      header = false;
      if (line.startsWith(COLUMNS[0])) continue; // строка заголовков
    }
    if (opts.limit !== null && stats.imported + batch.length >= opts.limit)
      break;
    stats.read++;
    const row = toPuzzleRow(parseCsvLine(line), opts.source);
    if (!row) {
      stats.skippedInvalid++;
      continue;
    }
    if (row.popularity < opts.minPopularity || row.nbPlays < opts.minPlays) {
      stats.skippedFiltered++;
      continue;
    }
    batch.push(row);
    if (batch.length >= opts.batchSize) await flush();
  }
  await flush();
  if (!opts.dryRun) await refreshThemeCounts(dataSource);
  return stats;
}

async function upsert(
  dataSource: DataSource,
  rows: PuzzleRow[],
): Promise<void> {
  // Дубликаты внутри одной пачки ломают ON CONFLICT — оставляем последний.
  const unique = [...new Map(rows.map((r) => [r.id, r])).values()];
  await dataSource
    .createQueryBuilder()
    .insert()
    .into('puzzles')
    .values(unique)
    .orUpdate(
      [
        'fen',
        'moves',
        'rating',
        'rating_deviation',
        'popularity',
        'nb_plays',
        'themes',
        'opening_tags',
        'game_url',
        'source',
      ],
      ['id'],
    )
    .execute();
}

export async function refreshThemeCounts(
  dataSource: DataSource,
): Promise<void> {
  await dataSource.transaction(async (m) => {
    await m.query('DELETE FROM puzzle_theme_counts');
    await m.query(
      `INSERT INTO puzzle_theme_counts (theme, count)
       SELECT t, count(*) FROM puzzles CROSS JOIN LATERAL unnest(themes) AS t GROUP BY t`,
    );
  });
}
