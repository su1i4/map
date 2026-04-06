import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsNotEmpty, MinLength } from 'class-validator';

export enum UserType {
  DRIVER = 'driver',
  PASSENGER = 'passenger',
}

export class AuthLoginDto {
  @ApiProperty({ example: 'user@example.com', description: 'The email of the user' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'strongPassword123', minLength: 8 })
  @MinLength(8)
  password!: string;
}

export class AuthRegisterDto extends AuthLoginDto {
  @ApiProperty({ 
    example: 'driver', 
    enum: UserType,
    description: 'The role of the user within the system' 
  })
  @IsEnum(UserType)
  @IsNotEmpty()
  type!: UserType;

    @ApiProperty({ example: '+996504244527', description: 'The phoneNumber of the user' })
 @IsNotEmpty()
  phoneNumber!: string;
}

export class AuthResponseDto {
  @ApiProperty({ example: 'jwt.token.here' })
  access_token!: string
}