import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Validate,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  Min,
} from 'class-validator';
import type { MoveClass } from '../game.entity';

export const MAX_MOVES = 1000;
const UCI_RE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
export const MOVE_CLASSES: MoveClass[] = [
  'best',
  'excellent',
  'good',
  'inaccuracy',
  'mistake',
  'blunder',
  'book',
];

@ValidatorConstraint({ name: 'uciOrNullEach' })
class UciOrNullEach implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return (
      Array.isArray(value) &&
      value.every(
        (v) => v === null || (typeof v === 'string' && UCI_RE.test(v)),
      )
    );
  }
  defaultMessage(): string {
    return 'INVALID_MOVES';
  }
}

export class CreateGameDto {
  @IsOptional()
  @IsString({ message: 'INVALID_FEN' })
  @MaxLength(100, { message: 'INVALID_FEN' })
  initialFen?: string;

  @Type(() => Number)
  @IsInt({ message: 'INVALID_LEVEL' })
  @Min(1, { message: 'INVALID_LEVEL' })
  @Max(10, { message: 'INVALID_LEVEL' })
  engineLevel!: number;

  @IsIn(['w', 'b'], { message: 'INVALID_COLOR' })
  userColor!: 'w' | 'b';
}

export class UpdateMovesDto {
  @IsArray({ message: 'INVALID_MOVES' })
  @ArrayMaxSize(MAX_MOVES, { message: 'TOO_MANY_MOVES' })
  @Matches(UCI_RE, { each: true, message: 'INVALID_MOVES' })
  moves!: string[];
}

export class SaveReviewDto {
  @IsInt()
  @Min(1)
  @Max(40)
  depth!: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  accuracyWhite!: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  accuracyBlack!: number;

  @IsArray()
  @ArrayMaxSize(MAX_MOVES)
  @IsIn(MOVE_CLASSES, { each: true })
  classes!: MoveClass[];

  @IsArray()
  @ArrayMaxSize(MAX_MOVES)
  @IsInt({ each: true })
  @Min(-10000, { each: true })
  @Max(10000, { each: true })
  evals!: number[];

  /** Лучший ход движка в позиции перед каждым ходом (null — нет) */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_MOVES)
  @Validate(UciOrNullEach)
  bestMoves?: (string | null)[];
}

export class ListQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;

  @IsOptional()
  @IsIn(['win', 'loss', 'draw'])
  outcome?: 'win' | 'loss' | 'draw';

  @IsOptional()
  @IsIn(['active', 'finished'])
  status?: 'active' | 'finished';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  level?: number;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  reviewed?: boolean;
}
