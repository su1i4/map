import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { Driver } from '../drivers/driver.entity';
import { Passenger } from '../passengers/passenger.entity';
import { Tariff } from 'src/tarrifs/tarrif.entity';

export enum RideStatus {
  DRIVER_ON_THE_WAY = 'driver_on_the_way',
  WAITING_PASSENGER = 'waiting_passenger',
  CANCELLED_DRIVER = 'cancelled_driver',
  CANCELLED_PASSENGER = 'cancelled_passenger',
  COMPLETED = 'completed',
}

@Entity()
export class Ride {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Driver, { eager: true })
  @JoinColumn()
  driver!: Driver;

  @ManyToOne(() => Passenger, { eager: true })
  @JoinColumn()
  passenger!: Passenger;

  @ManyToOne(() => Tariff, { eager: true })
  @JoinColumn()
  tariff!: Tariff;

  @Column()
  startLocation!: string;

  @Column()
  endLocation!: string;

  @Column({ type: 'float' })
  distanceKm!: number;

  @Column({ type: 'float', nullable: true })
  price?: number;

  @CreateDateColumn()
  createdAt!: Date;

  @Column({ type: 'enum', enum: RideStatus, default: RideStatus.DRIVER_ON_THE_WAY })
  status!: RideStatus;
}