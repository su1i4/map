import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class CreatePositionDto {
  @IsString({ message: 'INVALID_FEN' })
  @MaxLength(100, { message: 'INVALID_FEN' })
  fen!: string;

  @Transform(trim)
  @IsString({ message: 'INVALID_TITLE' })
  @MinLength(1, { message: 'INVALID_TITLE' })
  @MaxLength(80, { message: 'INVALID_TITLE' })
  title!: string;

  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'INVALID_NOTE' })
  @MaxLength(500, { message: 'INVALID_NOTE' })
  note?: string;
}
