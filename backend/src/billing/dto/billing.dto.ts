import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import type { PlanPeriod, PromoKind } from '../billing.entity';

const trimUpper = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

export class CheckoutDto {
  @IsIn(['month', 'year'])
  period!: PlanPeriod;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  promoCode?: string;
}

export class PromoCheckDto {
  @IsString()
  @MaxLength(40)
  code!: string;

  @IsOptional()
  @IsIn(['month', 'year'])
  period?: PlanPeriod;
}

export class PromoRedeemDto {
  @IsString()
  @MaxLength(40)
  code!: string;
}

export class MockCompleteDto {
  @IsIn(['succeeded', 'failed', 'canceled'])
  status!: 'succeeded' | 'failed' | 'canceled';
}

export class CreatePromoDto {
  @Transform(trimUpper)
  @Matches(/^[A-Z0-9_-]{3,40}$/, { message: 'INVALID_PROMO_CODE' })
  code!: string;

  @IsIn(['percent', 'days'])
  kind!: PromoKind;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @ValidateIf((o: CreatePromoDto) => o.kind === 'percent')
  @Max(100)
  value!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxUses?: number | null;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  expiresAt?: Date | null;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdatePromoDto {
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxUses?: number | null;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  expiresAt?: Date | null;
}
