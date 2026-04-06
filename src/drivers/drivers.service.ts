import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Driver } from './driver.entity'
import { CreateDriverDto, UpdateDriverDto } from './dto/create-driver.dto'

@Injectable()
export class DriversService {
  constructor(
    @InjectRepository(Driver)
    private repo: Repository<Driver>,
  ) {}

  findByEmail(email: string) {
    return this.repo.findOne({ where: { email } })
  }

  create(data: CreateDriverDto): Promise<Driver> {
    const { carId, tariffId, ...rest } = data
    const driver = this.repo.create({
      ...rest,
      car: carId ? { id: carId } : undefined,
      tariff: tariffId ? { id: tariffId } : undefined,
    })
    return this.repo.save(driver)
  }

  findAll(): Promise<Driver[]> {
    return this.repo.find()
  }

  findOne(id: number): Promise<Driver | null> {
    return this.repo.findOne({ where: { id } })
  }

  async update(id: number, data: UpdateDriverDto): Promise<Driver> {
    const { carId, tariffId, ...rest } = data

    const driver = await this.repo.preload({
      id,
      ...rest,
      ...(carId !== undefined && { car: { id: carId } }),
      ...(tariffId !== undefined && { tariff: { id: tariffId } }),
    })

    if (!driver) throw new NotFoundException(`Driver #${id} not found`)

    return this.repo.save(driver)
  }

  async remove(id: number) {
    await this.repo.delete(id)
    return { deleted: true }
  }
}