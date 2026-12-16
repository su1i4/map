import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../users/user.entity';
import type { LessonStep } from './steps';

@Entity('courses')
@Index('IDX_courses_level_order', ['level', 'order'])
export class Course {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index('UQ_courses_slug', { unique: true })
  @Column({ type: 'varchar', length: 80 })
  slug!: string;

  /** 0 — знакомство … 6 — эксперт */
  @Column({ type: 'smallint' })
  level!: number;

  @Column({ type: 'int', default: 0 })
  order!: number;

  @Column({ type: 'varchar', length: 120 })
  title!: string;

  @Column({ type: 'varchar', length: 500, default: '' })
  description!: string;

  @Column({ type: 'boolean', default: false })
  published!: boolean;

  /** Курс только для Premium */
  @Column({ type: 'boolean', default: false })
  premium!: boolean;

  @OneToMany(() => Lesson, (l) => l.course)
  lessons?: Lesson[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}

@Entity('lessons')
@Index('IDX_lessons_course_order', ['courseId', 'order'])
export class Lesson {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'course_id', type: 'uuid' })
  courseId!: string;

  @ManyToOne(() => Course, (c) => c.lessons, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'course_id' })
  course?: Course;

  @Index('UQ_lessons_slug', { unique: true })
  @Column({ type: 'varchar', length: 80 })
  slug!: string;

  @Column({ type: 'int', default: 0 })
  order!: number;

  @Column({ type: 'varchar', length: 120 })
  title!: string;

  @Column({ type: 'varchar', length: 300, default: '' })
  summary!: string;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  steps!: LessonStep[];

  @Column({ type: 'int', default: 10 })
  xp!: number;

  @Column({ type: 'boolean', default: false })
  published!: boolean;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}

@Entity('lesson_progress')
export class LessonProgress {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @PrimaryColumn({ name: 'lesson_id', type: 'uuid' })
  lessonId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @ManyToOne(() => Lesson, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lesson_id' })
  lesson?: Lesson;

  @Column({ type: 'varchar', length: 12, default: 'in_progress' })
  status!: 'in_progress' | 'completed';

  /** На каком шаге остановился (для продолжения) */
  @Column({ name: 'step_index', type: 'int', default: 0 })
  stepIndex!: number;

  /** Лучший результат 0..100 */
  @Column({ name: 'best_score', type: 'int', default: 0 })
  bestScore!: number;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt!: Date | null;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}

@Entity('user_stats')
export class UserStats {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ type: 'int', default: 0 })
  xp!: number;

  @Column({ name: 'current_streak', type: 'int', default: 0 })
  currentStreak!: number;

  @Column({ name: 'best_streak', type: 'int', default: 0 })
  bestStreak!: number;

  /** Последний день активности (в часовом поясе DAILY_PUZZLE_TZ) */
  @Column({ name: 'last_active_day', type: 'date', nullable: true })
  lastActiveDay!: string | null;

  /** Прошёл онбординг (выбор пути или тест уровня) */
  @Column({ type: 'boolean', default: false })
  onboarded!: boolean;

  /** Уровень, с которого открыта программа (уровни ниже доступны без замков) */
  @Column({ name: 'placement_level', type: 'smallint', nullable: true })
  placementLevel!: number | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
