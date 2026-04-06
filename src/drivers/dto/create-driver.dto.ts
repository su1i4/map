import { ApiProperty, PartialType } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsNumber, IsOptional, IsString, MinLength, Min, Max, IsPhoneNumber } from 'class-validator';

export class CreateDriverDto {
  @ApiProperty({ example: 'john@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'password123' })
  @MinLength(8)
  password!: string;

  @ApiProperty({ example: 'John' })
@IsOptional()
  @IsString()
  firstName?: string;

  @ApiProperty({ example: 'Doe' })
  @IsString()
@IsOptional()

  lastName?: string;

  @ApiProperty({ example: '+380987654321' })
@IsOptional()
@IsPhoneNumber()
@IsString()
  phoneNumber!: string;


  @ApiProperty({ example: 5, description: 'Years of experience' })
@IsOptional()
  @IsNumber()
  @Min(0)
  experience?: number;

  @ApiProperty({ example: 'AB123456', required: false })
  @IsOptional()
  @IsString()
  licenseNumber?: string;

  @ApiProperty({ example: 'https://storage.com/photo.jpg', required: false })
  @IsOptional()
  @IsString()
  photo?: string;

  @ApiProperty({ example: 1, required: false })
@IsOptional()
@IsNumber()
carId?: number;

@ApiProperty({ example: 1 })
@IsOptional()
@IsNumber()
tariffId?: number;
}

export class UpdateDriverDto extends PartialType(CreateDriverDto) {}