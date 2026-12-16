import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../users/user.entity';
import { Puzzle } from './puzzle.entity';

export type AttemptMode = 'rated' | 'theme' | 'daily' | 'review' | 'placement';
export type AttemptStatus = 'active' | 'solved' | 'failed';

@Entity('puzzle_attempts')
@Index('IDX_puzzle_attempts_user_puzzle', ['userId', 'puzzleId'])
@Index('IDX_puzzle_attempts_user_created', ['userId', 'createdAt'])
export class PuzzleAttempt {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ name: 'puzzle_id', type: 'varchar', length: 16 })
  puzzleId!: string;

  @ManyToOne(() => Puzzle, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'puzzle_id' })
  puzzle?: Puzzle;

  @Column({ type: 'varchar', length: 10 })
  mode!: AttemptMode;

  @Column({ type: 'varchar', length: 10, default: 'active' })
  status!: AttemptStatus;

  /** Сколько ходов из puzzle.moves уже сыграно (1 = подводка сыграна) */
  @Column({ type: 'smallint', default: 1 })
  progress!: number;

  /** Влияет ли попытка на рейтинг (первая встреча с задачей и без подсказок) */
  @Column({ type: 'boolean' })
  rated!: boolean;

  @Column({ name: 'hint_used', type: 'boolean', default: false })
  hintUsed!: boolean;

  @Column({ name: 'rating_before', type: 'real', nullable: true })
  ratingBefore!: number | null;

  @Column({ name: 'rating_after', type: 'real', nullable: true })
  ratingAfter!: number | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'finished_at', type: 'timestamptz', nullable: true })
  finishedAt!: Date | null;
}

@Entity('user_puzzle_ratings')
export class UserPuzzleRating {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ type: 'real', default: 1500 })
  rating!: number;

  @Column({ type: 'real', default: 350 })
  rd!: number;

  @Column({ type: 'real', default: 0.06 })
  volatility!: number;

  /** Сколько рейтинговых попыток */
  @Column({ type: 'int', default: 0 })
  nb!: number;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
