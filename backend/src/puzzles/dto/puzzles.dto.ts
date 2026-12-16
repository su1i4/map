import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  Matches,
  Max,
  Min,
} from 'class-validator';

export const DIFFICULTIES = [
  'easiest',
  'easier',
  'normal',
  'harder',
  'hardest',
] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export class NextPuzzleDto {
  @IsIn(['rated', 'theme'])
  mode!: 'rated' | 'theme';

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @Matches(/^[a-zA-Z0-9]{1,40}$/, { each: true })
  themes?: string[];

  @IsOptional()
  @IsIn(DIFFICULTIES)
  difficulty?: Difficulty;
}

export class PuzzleMoveDto {
  /** Номер хода в puzzle.moves, который сейчас делает игрок (защита от рассинхрона) */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  ply!: number;

  @Matches(/^[a-h][1-8][a-h][1-8][qrbn]?$/)
  uci!: string;
}

export class PuzzleIdParamDto {
  @Matches(/^[A-Za-z0-9]{1,16}$/)
  puzzleId!: string;
}

export class OnboardingChooseDto {
  @IsIn(['beginner', 'knows_rules', 'skip'])
  path!: 'beginner' | 'knows_rules' | 'skip';
}
