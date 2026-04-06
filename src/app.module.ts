import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { AuthModule } from './auth/auth.module'
import { DriversModule } from './drivers/drivers.module'
import { Driver } from './drivers/driver.entity'
import { CarsModule } from './cars/cars.module'
import { Passenger } from './passengers/passenger.entity'
import { Car } from './cars/car.entity'
import { Tariff } from './tarrifs/tarrif.entity'
import { TariffsModule } from './tarrifs/tarrifs.module'
import { RidesModule } from './rides/rides.module'
import { Ride } from './rides/ride.entity'

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: 'localhost',
      port: 5433,
      username: 'postgres',
      password: 'root',
      database: 'postgres',
      synchronize: true,
      entities: [Driver, Passenger, Car, Tariff, Ride],
    }),
    RidesModule,
    TariffsModule,
    DriversModule,
    AuthModule,
    CarsModule
  ],
})
export class AppModule {}