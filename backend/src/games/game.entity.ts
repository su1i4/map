import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { GameResult, Termination } from '../chess/chess-utils';
import { User } from '../users/user.entity';

export type GameStatus = 'active' | 'finished';
export type MoveClass =
  'best' | 'excellent' | 'good' | 'inaccuracy' | 'mistake' | 'blunder' | 'book';

export interface GameReview {
  depth: number;
  accuracyWhite: number;
  accuracyBlack: number;
  /** Классификация каждого хода, по индексу в moves */
  classes: MoveClass[];
  /** Оценка после каждого хода в сантипешках с точки зрения белых (мат → ±10000) */
  evals: number[];
}

@Entity('games')
@Index('IDX_games_user_created', ['userId', 'createdAt'])
export class Game {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  /** Уровень бота 1–10 */
  @Column({ name: 'engine_level', type: 'smallint' })
  engineLevel!: number;

  @Column({ name: 'user_color', type: 'char', length: 1 })
  userColor!: 'w' | 'b';

  @Column({ name: 'initial_fen', type: 'varchar', length: 100 })
  initialFen!: string;

  /** Ходы в UCI: e2e4, e7e8q */
  @Column({ type: 'text', array: true, default: () => "'{}'" })
  moves!: string[];

  @Column({ type: 'text', default: '' })
  pgn!: string;

  @Column({ type: 'varchar', length: 7, default: '*' })
  result!: GameResult;

  @Column({ type: 'varchar', length: 24, nullable: true })
  termination!: Termination | null;

  @Column({ type: 'varchar', length: 10, default: 'active' })
  status!: GameStatus;

  @Column({ type: 'jsonb', nullable: true })
  review!: GameReview | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @Column({ name: 'finished_at', type: 'timestamptz', nullable: true })
  finishedAt!: Date | null;
}
