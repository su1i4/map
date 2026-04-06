import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity()
export class Passenger {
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

  @Column({ unique: true })
  phoneNumber!: string;

  @Column({ type: 'float', default: 5.0 })
  rating?: number;

  @Column({ nullable: true })
  photo?: string;

  @Column({ default: 'passenger' })
  type!: string;

   @Column({ type: 'float', nullable: true })
  currentLat?: number;

  @Column({ type: 'float', nullable: true })
  currentLng?: number;
}