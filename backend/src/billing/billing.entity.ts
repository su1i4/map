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

/** Подписка: Premium действует до premium_until. Нет строки или дата в прошлом — Free. */
@Entity('subscriptions')
export class Subscription {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ name: 'premium_until', type: 'timestamptz', nullable: true })
  premiumUntil!: Date | null;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}

export type PlanPeriod = 'month' | 'year';
export type PaymentStatus = 'pending' | 'succeeded' | 'failed' | 'canceled';

@Entity('payments')
@Index('IDX_payments_user_created', ['userId', 'createdAt'])
@Index('UQ_payments_provider_ref', ['provider', 'providerPaymentId'], {
  unique: true,
  where: '"provider_payment_id" IS NOT NULL',
})
export class Payment {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ type: 'varchar', length: 20 })
  provider!: string;

  @Column({
    name: 'provider_payment_id',
    type: 'varchar',
    length: 120,
    nullable: true,
  })
  providerPaymentId!: string | null;

  @Column({ type: 'varchar', length: 10 })
  period!: PlanPeriod;

  /** Сумма в сомах (целое) */
  @Column({ type: 'int' })
  amount!: number;

  @Column({ type: 'varchar', length: 3, default: 'KGS' })
  currency!: string;

  @Column({ type: 'varchar', length: 12, default: 'pending' })
  status!: PaymentStatus;

  @Column({ name: 'promo_code_id', type: 'uuid', nullable: true })
  promoCodeId!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'paid_at', type: 'timestamptz', nullable: true })
  paidAt!: Date | null;
}

export type PromoKind = 'percent' | 'days';

@Entity('promo_codes')
export class PromoCode {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Хранится в верхнем регистре */
  @Index('UQ_promo_codes_code', { unique: true })
  @Column({ type: 'varchar', length: 40 })
  code!: string;

  /** percent — скидка на оплату; days — бесплатные дни Premium без оплаты */
  @Column({ type: 'varchar', length: 10 })
  kind!: PromoKind;

  @Column({ type: 'int' })
  value!: number;

  @Column({ name: 'max_uses', type: 'int', nullable: true })
  maxUses!: number | null;

  @Column({ type: 'int', default: 0 })
  used!: number;

  @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
  expiresAt!: Date | null;

  @Column({ type: 'boolean', default: true })
  active!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

/** Один промокод — один раз на пользователя. */
@Entity('promo_redemptions')
export class PromoRedemption {
  @PrimaryColumn({ name: 'promo_code_id', type: 'uuid' })
  promoCodeId!: string;

  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => PromoCode, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'promo_code_id' })
  promo?: PromoCode;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @CreateDateColumn({ name: 'redeemed_at', type: 'timestamptz' })
  redeemedAt!: Date;
}

/** Счётчики использования по дням (разборы партий и т.п.). */
@Entity('usage_counters')
export class UsageCounter {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @PrimaryColumn({ type: 'date' })
  day!: string;

  @PrimaryColumn({ type: 'varchar', length: 20 })
  kind!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ type: 'int', default: 0 })
  count!: number;
}
