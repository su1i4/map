import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export class SaveProgressDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(40)
  stepIndex!: number;
}

export class CompleteLessonDto {
  /** Ответы по индексам шагов; для теории/демо — null */
  @IsArray()
  answers!: unknown[];
}

export class CourseDto {
  @Transform(trim)
  @Matches(SLUG, { message: 'INVALID_SLUG' })
  @MaxLength(80)
  slug!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(6)
  level!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10000)
  order!: number;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  title!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsBoolean()
  published?: boolean;

  @IsOptional()
  @IsBoolean()
  premium?: boolean;
}

export class LessonDto {
  @IsUUID()
  courseId!: string;

  @Transform(trim)
  @Matches(SLUG, { message: 'INVALID_SLUG' })
  @MaxLength(80)
  slug!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10000)
  order!: number;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  title!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(300)
  summary?: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1000)
  xp!: number;

  @IsOptional()
  @IsBoolean()
  published?: boolean;

  /** Проверяются отдельно validateSteps() — с номером шага в ошибке */
  @IsArray()
  steps!: unknown[];
}
