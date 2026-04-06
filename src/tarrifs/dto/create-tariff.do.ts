import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsBoolean, IsNumber, IsOptional, Min } from 'class-validator';
import { TariffType } from '../tarrif.entity';

export class CreateTariffDto {
  @ApiProperty({ enum: TariffType, example: TariffType.ECONOM })
  @IsEnum(TariffType)
  type!: TariffType;

  @ApiProperty({ example: 50 })
  @IsNumber()
  @Min(0)
  baseFare!: number;

  @ApiProperty({ example: 10 })
  @IsNumber()
  @Min(0)
  pricePerKm!: number;

  @ApiProperty({ example: 2 })
  @IsNumber()
  @Min(0)
  pricePerMinute!: number;

  @ApiProperty({ example: 1, required: false, default: 1 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  surgeMultiplier?: number;

  @ApiProperty({ example: true, required: false, default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}