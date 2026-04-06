import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RidesService } from './rides.service';
import { RidesController } from './rides.controller';
import { Ride } from './ride.entity';
import { Driver } from '../drivers/driver.entity';
import { Passenger } from '../passengers/passenger.entity';
import { Tariff } from 'src/tarrifs/tarrif.entity';
import { RidesGateway } from './rides.gateway';

@Module({
  imports: [TypeOrmModule.forFeature([Ride, Driver, Passenger, Tariff])],
  providers: [RidesService, RidesGateway],
  controllers: [RidesController, Ride],
})
export class RidesModule {}