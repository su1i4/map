import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Car } from './car.entity'; 
import { CreateCarDto, UpdateCarDto } from './dto/car.dto';

@Injectable()
export class CarsService {
  constructor(
    @InjectRepository(Car)
    private readonly carRepository: Repository<Car>,
  ) {}

  async create(createCarDto: CreateCarDto): Promise<Car> {
    const newCar = this.carRepository.create(createCarDto);
    return await this.carRepository.save(newCar);
  }

  async findAll(): Promise<Car[]> {
    return await this.carRepository.find({ relations: ['driver'] });
  }

  async findOne(id: number): Promise<Car> {
    const car = await this.carRepository.findOne({ 
      where: { id },
      relations: ['driver'] 
    });
    
    if (!car) {
      throw new NotFoundException(`Car with ID ${id} not found`);
    }
    return car;
  }

  async update(id: number, updateCarDto: UpdateCarDto): Promise<Car> {
    const car = await this.carRepository.preload({
      id: id,
      ...updateCarDto,
    });

    if (!car) {
      throw new NotFoundException(`Car with ID ${id} not found`);
    }

    return await this.carRepository.save(car);
  }

  async remove(id: number) {
    const car = await this.findOne(id);
    await this.carRepository.remove(car);
    return { deleted: true, id };
  }
}