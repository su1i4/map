import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, IsOptional, MinLength, IsPhoneNumber } from 'class-validator';

export class CreatePassengerDto {
  @ApiProperty({ example: 'passenger@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'password123' })
  @MinLength(8)
  password!: string;

  @ApiProperty({ example: 'Ivan' })
  @IsString()
    @IsOptional()
  firstName?: string;

  @ApiProperty({ example: 'Ivanov' })
  @IsString()
    @IsOptional()
  lastName?: string;

  @ApiProperty({ example: '+79991234567' })
  @IsPhoneNumber()
  phoneNumber!: string;

  @ApiProperty({ example: 'https://cdn.com/avatar.jpg', required: false })
  @IsOptional()
  @IsString()
  photo?: string;
}