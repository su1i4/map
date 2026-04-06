import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Tariff, TariffType } from './tarrif.entity';
import { CreateTariffDto } from './dto/create-tariff.do';

@Injectable()
export class TariffsService {
  constructor(
    @InjectRepository(Tariff)
    private repo: Repository<Tariff>,
  ) {}

  findAll(): Promise<Tariff[]> {
    return this.repo.find();
  }

  async findByType(type: TariffType): Promise<Tariff> {
    const tariff = await this.repo.findOne({ where: { type } });
    if (!tariff) throw new NotFoundException(`Tariff type "${type}" not found`);
    return tariff;
  }

  create(data: CreateTariffDto): Promise<any> {
    const tariff = this.repo.create(data as any);
    return this.repo.save(tariff);
  }
}