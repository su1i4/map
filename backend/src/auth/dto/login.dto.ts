import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'INVALID_EMAIL' })
  @MaxLength(254, { message: 'INVALID_EMAIL' })
  email!: string;

  @IsString({ message: 'INVALID_PASSWORD' })
  @MinLength(1, { message: 'INVALID_PASSWORD' })
  @MaxLength(128, { message: 'INVALID_PASSWORD' })
  password!: string;
}
