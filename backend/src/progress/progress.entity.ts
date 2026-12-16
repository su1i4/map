import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../users/user.entity';

/** Активность по дням — для серии, календаря и аналитики. */
@Entity('user_activity_days')
export class UserActivityDay {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @PrimaryColumn({ type: 'date' })
  day!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ type: 'int', default: 0 })
  puzzles!: number;

  @Column({ type: 'int', default: 0 })
  lessons!: number;

  @Column({ type: 'int', default: 0 })
  games!: number;

  @Column({ type: 'int', default: 0 })
  reviews!: number;

  @Column({ type: 'int', default: 0 })
  xp!: number;
}

@Entity('user_achievements')
export class UserAchievement {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @PrimaryColumn({ type: 'varchar', length: 40 })
  code!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @CreateDateColumn({ name: 'unlocked_at', type: 'timestamptz' })
  unlockedAt!: Date;

  /** Пользователь уже видел уведомление */
  @Column({ type: 'boolean', default: false })
  seen!: boolean;
}

export type ReviewKind = 'puzzle' | 'lesson_step' | 'game_move';
export type ReviewStatus = 'active' | 'mastered';

/** Карточка интервального повторения (ошибка, к которой нужно вернуться). */
@Entity('review_items')
@Index('UQ_review_items_user_kind_ref', ['userId', 'kind', 'ref'], {
  unique: true,
})
@Index('IDX_review_items_user_status_due', ['userId', 'status', 'dueAt'])
export class ReviewItem {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ type: 'varchar', length: 12 })
  kind!: ReviewKind;

  /** puzzle: id задачи; lesson_step: lessonId:index; game_move: gameId:ply */
  @Column({ type: 'varchar', length: 80 })
  ref!: string;

  /** Копия задания (ответы только на сервере) */
  @Column({ type: 'jsonb', default: () => "'{}'" })
  payload!: Record<string, unknown>;

  @Column({ type: 'varchar', length: 10, default: 'active' })
  status!: ReviewStatus;

  @Column({ name: 'due_at', type: 'timestamptz' })
  dueAt!: Date;

  @Column({ name: 'interval_days', type: 'real', default: 0 })
  intervalDays!: number;

  @Column({ type: 'real', default: 2.5 })
  ease!: number;

  @Column({ type: 'int', default: 0 })
  reps!: number;

  @Column({ type: 'int', default: 0 })
  lapses!: number;

  @Column({ name: 'last_reviewed_at', type: 'timestamptz', nullable: true })
  lastReviewedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

export type FavoriteKind = 'puzzle' | 'game' | 'position' | 'lesson';

@Entity('favorites')
@Index('UQ_favorites_user_kind_ref', ['userId', 'kind', 'refId'], {
  unique: true,
})
@Index('IDX_favorites_user_created', ['userId', 'createdAt'])
export class Favorite {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ type: 'varchar', length: 10 })
  kind!: FavoriteKind;

  @Column({ name: 'ref_id', type: 'varchar', length: 64 })
  refId!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

@Entity('collections')
@Index('IDX_collections_user', ['userId'])
export class Collection {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ type: 'varchar', length: 60 })
  name!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

@Entity('collection_items')
export class CollectionItem {
  @PrimaryColumn({ name: 'collection_id', type: 'uuid' })
  collectionId!: string;

  @PrimaryColumn({ name: 'favorite_id', type: 'uuid' })
  favoriteId!: string;

  @ManyToOne(() => Collection, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collection_id' })
  collection?: Collection;

  @ManyToOne(() => Favorite, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'favorite_id' })
  favorite?: Favorite;

  @CreateDateColumn({ name: 'added_at', type: 'timestamptz' })
  addedAt!: Date;
}

export interface PlacementResult {
  puzzleId: string;
  rating: number;
  solved: boolean;
}

/** Тест уровня (онбординг): серия задач с подстройкой сложности. */
@Entity('placement_tests')
export class PlacementTest {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ type: 'varchar', length: 10, default: 'active' })
  status!: 'active' | 'finished';

  /** Сколько задач уже пройдено */
  @Column({ type: 'smallint', default: 0 })
  step!: number;

  /** Текущая целевая сложность */
  @Column({ type: 'int', default: 1200 })
  target!: number;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  results!: PlacementResult[];

  @Column({ name: 'attempt_id', type: 'uuid', nullable: true })
  attemptId!: string | null;

  @Column({ type: 'int', nullable: true })
  estimate!: number | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'finished_at', type: 'timestamptz', nullable: true })
  finishedAt!: Date | null;
}
