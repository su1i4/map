import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class RegisterDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'INVALID_EMAIL' })
  @MaxLength(254, { message: 'INVALID_EMAIL' })
  email!: string;

  @IsString({ message: 'INVALID_PASSWORD' })
  @MinLength(8, { message: 'PASSWORD_TOO_SHORT' })
  @MaxLength(128, { message: 'PASSWORD_TOO_LONG' })
  @Matches(/(?=.*\p{L})(?=.*\d)/u, { message: 'PASSWORD_TOO_WEAK' })
  password!: string;

  @Transform(trim)
  @IsString({ message: 'INVALID_DISPLAY_NAME' })
  @MinLength(2, { message: 'INVALID_DISPLAY_NAME' })
  @MaxLength(50, { message: 'INVALID_DISPLAY_NAME' })
  displayName!: string;
}
