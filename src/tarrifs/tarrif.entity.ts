import { ApiProperty } from '@nestjs/swagger';
import { Driver } from 'src/drivers/driver.entity';
import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';

export enum TariffType {
  ECONOM = 'econom',
  COMFORT = 'comfort',
  BUSINESS = 'business',
}

@Entity()
export class Tariff {
  @ApiProperty({ example: 1 })
  @PrimaryGeneratedColumn()
  id!: number;

  @ApiProperty({ enum: TariffType, example: TariffType.ECONOM })
  @Column({ type: 'enum', enum: TariffType })
  type!: TariffType;

  @ApiProperty({ example: 50 })
  @Column({ type: 'float' })
  baseFare!: number;

  @ApiProperty({ example: 10 })
  @Column({ type: 'float' })
  pricePerKm!: number;

  @ApiProperty({ example: 2 })
  @Column({ type: 'float' })
  pricePerMinute!: number;

  @ApiProperty({ example: 1, default: 1 })
  @Column({ type: 'float', default: 1 })
  surgeMultiplier!: number;

  @ApiProperty({ example: true, default: true })
  @Column({ default: true })
  isActive!: boolean;

  @OneToMany(() => Driver, (driver) => driver.tariff)
  drivers?: Driver[];
  // ↑ no @ApiProperty — avoid circular ref with Driver entity
}