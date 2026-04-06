import { Entity, PrimaryGeneratedColumn, Column, OneToOne } from 'typeorm';
import { Driver } from '../drivers/driver.entity';

export enum CarQuality {
  NEW = 'new',
  USED = 'used',
  CERTIFIED = 'certified',
}

@Entity()
export class Car {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  company!: string;

  @Column()
  model!: string;

  @Column({ type: 'int' })
  year!: number;

  @Column()
  color!: string;

  @Column({
    type: 'enum',
    enum: CarQuality,
    default: CarQuality.USED,
  })
  quality!: CarQuality;

  @OneToOne(() => Driver, (driver) => driver.car)
  driver?: Driver;
}