import { Entity, PrimaryGeneratedColumn, Column, OneToOne, JoinColumn, ManyToOne } from 'typeorm';
import { Car } from '../cars/car.entity';
import { Tariff } from 'src/tarrifs/tarrif.entity';

@Entity()
export class Driver {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ unique: true })
  email!: string;

  @Column({ select: false })
  password!: string;

  @Column({nullable: true})
  firstName?: string;

  @Column({nullable: true})
  lastName?: string;

  @Column({ nullable: true })
  photo?: string;

  @Column({ unique: true })
  phoneNumber?: string;

  @Column({ type: 'int', default: 0 })
  experience?: number;

  @Column({ type: 'float', default: 5.0 })
  rating?: number;

  @Column({ nullable: true })
  licenseNumber?: string;

  @Column({ default: 'offline' })
  status?: string;

  @OneToOne(() => Car, (car) => car.driver, { eager: true, cascade: false})
  @JoinColumn()
  car?: Car;

  @ManyToOne(() => Tariff, { eager: true })
  tariff!: Tariff;

  @Column({ default: 'driver' })
  type!: string;

   @Column({ type: 'float', nullable: true })
  currentLat?: number;

  @Column({ type: 'float', nullable: true })
  currentLng?: number;
}