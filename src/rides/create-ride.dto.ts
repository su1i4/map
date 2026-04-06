import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsString, IsNotEmpty } from 'class-validator';

export class CreateRideDto {
  @ApiProperty({ example: 1 })
  driverId!: number;

  @ApiProperty({ example: 1 })
  passengerId!: number;

  @ApiProperty({ example: 1 })
  tariffId!: number;

  @ApiProperty({ example: 'Kyiv, Main Street 1' })
  @IsString()
  @IsNotEmpty()
  startLocation!: string;

  @ApiProperty({ example: 'Kyiv, Central Station' })
  @IsString()
  @IsNotEmpty()
  endLocation!: string;

  @ApiProperty({ example: 12.5 })
  @IsNumber()
  distanceKm!: number;
}