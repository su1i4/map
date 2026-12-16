import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { validatePosition } from '../chess/chess-utils';
import { ErrorCode } from '../common/error-codes';
import { CreatePositionDto } from './dto/positions.dto';
import { SavedPosition } from './saved-position.entity';

export interface PositionDto {
  id: string;
  fen: string;
  title: string;
  note: string;
  createdAt: string;
}

const MAX_POSITIONS_PER_USER = 500;

@Injectable()
export class PositionsService {
  constructor(
    @InjectRepository(SavedPosition)
    private readonly positions: Repository<SavedPosition>,
  ) {}

  async create(userId: string, dto: CreatePositionDto): Promise<PositionDto> {
    const checked = validatePosition(dto.fen);
    if (!checked.ok) throw new BadRequestException(ErrorCode.InvalidFen);
    const count = await this.positions.count({ where: { userId } });
    if (count >= MAX_POSITIONS_PER_USER) {
      throw new BadRequestException(ErrorCode.PositionsLimit);
    }
    const saved = await this.positions.save(
      this.positions.create({
        userId,
        fen: checked.fen,
        title: dto.title,
        note: dto.note ?? '',
      }),
    );
    return toDto(saved);
  }

  async list(userId: string): Promise<PositionDto[]> {
    const rows = await this.positions.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
    return rows.map(toDto);
  }

  async remove(userId: string, id: string): Promise<void> {
    const res = await this.positions.delete({ id, userId });
    if (!res.affected) throw new NotFoundException(ErrorCode.PositionNotFound);
  }
}

function toDto(p: SavedPosition): PositionDto {
  return {
    id: p.id,
    fen: p.fen,
    title: p.title,
    note: p.note,
    createdAt: p.createdAt.toISOString(),
  };
}
