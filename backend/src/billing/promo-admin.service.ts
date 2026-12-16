import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ErrorCode } from '../common/error-codes';
import { PromoCode } from './billing.entity';
import { CreatePromoDto, UpdatePromoDto } from './dto/billing.dto';

@Injectable()
export class PromoAdminService {
  constructor(
    @InjectRepository(PromoCode) private readonly promos: Repository<PromoCode>,
  ) {}

  async list() {
    const rows = await this.promos.find({ order: { createdAt: 'DESC' } });
    return rows.map(toDto);
  }

  async create(dto: CreatePromoDto) {
    if (await this.promos.existsBy({ code: dto.code }))
      throw new ConflictException(ErrorCode.PromoCodeTaken);
    const row = await this.promos.save(
      this.promos.create({
        code: dto.code,
        kind: dto.kind,
        value: dto.value,
        maxUses: dto.maxUses ?? null,
        expiresAt: dto.expiresAt ?? null,
        active: dto.active ?? true,
        used: 0,
      }),
    );
    return toDto(row);
  }

  async update(id: string, dto: UpdatePromoDto) {
    const row = await this.promos.findOneBy({ id });
    if (!row) throw new NotFoundException(ErrorCode.PromoInvalid);
    if (dto.active !== undefined) row.active = dto.active;
    if (dto.maxUses !== undefined) row.maxUses = dto.maxUses;
    if (dto.expiresAt !== undefined) row.expiresAt = dto.expiresAt;
    return toDto(await this.promos.save(row));
  }
}

function toDto(p: PromoCode) {
  return {
    id: p.id,
    code: p.code,
    kind: p.kind,
    value: p.value,
    maxUses: p.maxUses,
    used: p.used,
    expiresAt: p.expiresAt?.toISOString() ?? null,
    active: p.active,
    createdAt: p.createdAt.toISOString(),
  };
}
