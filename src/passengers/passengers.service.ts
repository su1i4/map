// passengers.service.ts
import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Passenger } from './passenger.entity'
import { CreatePassengerDto } from './dto/create-passenger.dto'

@Injectable()
export class PassengersService {
  constructor(
    @InjectRepository(Passenger)
    private repo: Repository<Passenger>,
  ) {}

  findByEmail(email: string) {
    return this.repo.findOne({ where: { email } })
  }

  create(data: CreatePassengerDto) {
    const passenger = this.repo.create(data)
    return this.repo.save(passenger)
  }

  findAll() {
    return this.repo.find()
  }

  findOne(id: number) {
    return this.repo.findOne({ where: { id } })
  }

  async update(id: number, data: Partial<CreatePassengerDto>) {
    await this.repo.update(id, data)
    return this.findOne(id)
  }

  async remove(id: number) {
    await this.repo.delete(id)
    return { deleted: true }
  }
}