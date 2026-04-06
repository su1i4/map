import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Ride, RideStatus } from './ride.entity';
import { Driver } from '../drivers/driver.entity';
import { Passenger } from '../passengers/passenger.entity';
import { Tariff } from 'src/tarrifs/tarrif.entity';
import { CreateRideDto } from './create-ride.dto';

@Injectable()
export class RidesService {
  constructor(
    @InjectRepository(Ride)
    private repo: Repository<Ride>,
    @InjectRepository(Driver)
    private driverRepo: Repository<Driver>,
    @InjectRepository(Passenger)
    private passengerRepo: Repository<Passenger>,
    @InjectRepository(Tariff)
    private tariffRepo: Repository<Tariff>,
  ) {}

  async create(data: CreateRideDto) {
    const driver = await this.driverRepo.findOne({ where: { id: data.driverId } });
    const passenger = await this.passengerRepo.findOne({ where: { id: data.passengerId } });
    const tariff = await this.tariffRepo.findOne({ where: { id: data.tariffId } });

    console.log(driver,'asdasd', passenger, 'asdasdsadsadasdas', tariff);

    if (!driver || !passenger || !tariff) {
      throw new Error('Driver, passenger or tariff not found');
    }

    const ride = this.repo.create({
      driver,
      passenger,
      tariff,
      startLocation: data.startLocation,
      endLocation: data.endLocation,
      distanceKm: data.distanceKm,
      price: data.distanceKm * tariff.pricePerKm + tariff.baseFare,
    });
    

    return this.repo.save(ride);
  }

  findAll() {
    return this.repo.find();
  }

  findOne(id: number) {
    return this.repo.findOne({ where: { id } });
  }

  async completeRide(id: number) {
    const ride = await this.findOne(id);
    if (!ride) throw new Error('Ride not found');
    ride.status = RideStatus.COMPLETED;
    return this.repo.save(ride);
  }

  async cancelRide(id: number, cancelledBy: 'driver' | 'passenger') {
  const ride = await this.findOne(id);
  if (!ride) throw new Error('Ride not found');

  ride.status =
    cancelledBy === 'driver'
      ? RideStatus.CANCELLED_DRIVER
      : RideStatus.CANCELLED_PASSENGER;

  return this.repo.save(ride);
}
}