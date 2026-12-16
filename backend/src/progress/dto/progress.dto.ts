import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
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
import type { FavoriteKind } from '../progress.entity';

export const FAVORITE_KINDS: FavoriteKind[] = [
  'puzzle',
  'game',
  'position',
  'lesson',
];

export class PageQueryDto {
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
  @Max(100_000)
  offset?: number;
}

export class ReviewQueueQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}

export class ReviewAnswerDto {
  /** Для ошибки из партии: ход в UCI */
  @IsOptional()
  @Matches(/^[a-h][1-8][a-h][1-8][qrbn]?$/, { message: 'INVALID_MOVES' })
  uci?: string;

  /** Движок на клиенте признал ход не хуже лучшего */
  @IsOptional()
  @IsBoolean()
  engineOk?: boolean;

  /** Для шага урока: ответ в формате урока */
  @IsOptional()
  answer?: unknown;
}

export class FavoriteDtoIn {
  @IsIn(FAVORITE_KINDS)
  kind!: FavoriteKind;

  @IsString()
  @MinLength(1)
  @MaxLength(64)
  refId!: string;
}

export class FavoritesQueryDto extends PageQueryDto {
  @IsOptional()
  @IsIn(FAVORITE_KINDS)
  kind?: FavoriteKind;

  @IsOptional()
  @IsUUID()
  collectionId?: string;
}

export class FavoritesCheckQueryDto {
  @IsIn(FAVORITE_KINDS)
  kind!: FavoriteKind;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.split(',').filter(Boolean) : value,
  )
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  ids!: string[];
}

export class CollectionDto {
  @IsString()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @MinLength(1)
  @MaxLength(60)
  name!: string;
}

export class SeenDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  codes?: string[];
}

export class HistoryPuzzlesQueryDto extends PageQueryDto {
  @IsOptional()
  @IsIn(['solved', 'failed'])
  status?: 'solved' | 'failed';

  @IsOptional()
  @IsIn(['rated', 'theme', 'daily', 'review', 'placement'])
  mode?: string;

  @IsOptional()
  @Matches(/^[A-Za-z0-9]{1,40}$/)
  theme?: string;
}
