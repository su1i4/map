import { ApiProperty, PartialType } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber, IsString, IsEnum, Min, Max } from 'class-validator';

export enum CarQuality {
  NEW = 'new',
  USED = 'used',
  CERTIFIED = 'certified'
}

export class CreateCarDto {
  @ApiProperty({ example: 'Tesla' })
  @IsString()
  @IsNotEmpty()
  company!: string;

  @ApiProperty({ example: 'Model 3' })
  @IsString()
  @IsNotEmpty()
  model!: string;

  @ApiProperty({ example: 2024 })
  @IsNumber()
  @Min(1900)
  @Max(2026)
  year!: number;

  @ApiProperty({ example: 'Midnight Silver' })
  @IsString()
  @IsNotEmpty()
  color!: string;

  @ApiProperty({ enum: CarQuality, example: 'new' })
  @IsEnum(CarQuality)
  quality!: CarQuality;
}

export class UpdateCarDto extends PartialType(CreateCarDto) {}