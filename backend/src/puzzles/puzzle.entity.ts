import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * Задача в формате базы Lichess:
 * fen — позиция ДО хода соперника; moves[0] — ход соперника (подводка),
 * дальше ходы решающего и ответы соперника по очереди.
 */
@Entity('puzzles')
@Index('IDX_puzzles_rating', ['rating'])
export class Puzzle {
  @PrimaryColumn({ type: 'varchar', length: 16 })
  id!: string;

  @Column({ type: 'varchar', length: 100 })
  fen!: string;

  @Column({ type: 'text', array: true })
  moves!: string[];

  @Column({ type: 'int' })
  rating!: number;

  @Column({ name: 'rating_deviation', type: 'int', default: 80 })
  ratingDeviation!: number;

  @Column({ type: 'int', default: 0 })
  popularity!: number;

  @Column({ name: 'nb_plays', type: 'int', default: 0 })
  nbPlays!: number;

  @Index('IDX_puzzles_themes', { synchronize: false })
  @Column({ type: 'text', array: true, default: () => "'{}'" })
  themes!: string[];

  @Column({
    name: 'opening_tags',
    type: 'text',
    array: true,
    default: () => "'{}'",
  })
  openingTags!: string[];

  @Column({ name: 'game_url', type: 'varchar', length: 255, nullable: true })
  gameUrl!: string | null;

  @Column({ type: 'varchar', length: 10, default: 'lichess' })
  source!: 'lichess' | 'seed';
}

@Entity('puzzle_theme_counts')
export class PuzzleThemeCount {
  @PrimaryColumn({ type: 'varchar', length: 40 })
  theme!: string;

  @Column({ type: 'int' })
  count!: number;
}

@Entity('daily_puzzles')
export class DailyPuzzle {
  @PrimaryColumn({ type: 'date' })
  day!: string;

  @Column({ name: 'puzzle_id', type: 'varchar', length: 16 })
  puzzleId!: string;
}
