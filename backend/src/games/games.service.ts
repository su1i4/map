import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Chess } from 'chess.js';
import { Repository } from 'typeorm';
import {
  ActivityService,
  LOSS_SQL,
  WIN_SQL,
} from '../progress/activity.service';
import { ReviewsService } from '../progress/reviews.service';
import {
  DEFAULT_POSITION,
  IllegalMoveError,
  outcome,
  replay,
  validatePosition,
} from '../chess/chess-utils';
import { ErrorCode } from '../common/error-codes';
import { CreateGameDto, ListQueryDto, SaveReviewDto } from './dto/games.dto';
import { Game } from './game.entity';

export interface GameSummary {
  id: string;
  engineLevel: number;
  userColor: 'w' | 'b';
  result: Game['result'];
  termination: Game['termination'];
  status: Game['status'];
  moveCount: number;
  initialFen: string;
  accuracy: number | null;
  createdAt: string;
  finishedAt: string | null;
}

export type GameDto = Omit<
  Game,
  'user' | 'userId' | 'createdAt' | 'updatedAt' | 'finishedAt'
> & {
  createdAt: string;
  updatedAt: string;
  finishedAt: string | null;
};

@Injectable()
export class GamesService {
  constructor(
    @InjectRepository(Game) private readonly games: Repository<Game>,
    private readonly activity: ActivityService,
    private readonly reviews: ReviewsService,
  ) {}

  async create(userId: string, dto: CreateGameDto): Promise<GameDto> {
    let initialFen = DEFAULT_POSITION;
    if (dto.initialFen) {
      const checked = validatePosition(dto.initialFen);
      if (!checked.ok) throw new BadRequestException(ErrorCode.InvalidFen);
      if (outcome(new Chess(checked.fen)).result !== '*') {
        throw new BadRequestException(ErrorCode.PositionIsGameOver);
      }
      initialFen = checked.fen;
    }
    const game = this.games.create({
      userId,
      engineLevel: dto.engineLevel,
      userColor: dto.userColor,
      initialFen,
      moves: [],
      pgn: buildPgn(new Chess(initialFen), initialFen, '*'),
      result: '*',
      termination: null,
      status: 'active',
      review: null,
      finishedAt: null,
    });
    return toDto(await this.games.save(game));
  }

  async updateMoves(
    userId: string,
    id: string,
    moves: string[],
  ): Promise<GameDto> {
    const game = await this.findOwn(userId, id);
    if (game.status === 'finished')
      throw new ConflictException(ErrorCode.GameFinished);

    let replayed: ReturnType<typeof replay>;
    try {
      replayed = replay(game.initialFen, moves);
    } catch (e) {
      if (e instanceof IllegalMoveError) {
        throw new BadRequestException({
          statusCode: 400,
          message: ErrorCode.IllegalMove,
          moveIndex: e.index,
        });
      }
      throw e;
    }

    game.moves = moves;
    game.result = replayed.result;
    game.termination = replayed.termination;
    game.pgn = buildPgn(replayed.chess, game.initialFen, replayed.result);
    if (replayed.result !== '*') {
      game.status = 'finished';
      game.finishedAt = new Date();
    }
    const saved = await this.games.save(game);
    if (saved.status === 'finished') await this.recordFinished(saved);
    return toDto(saved);
  }

  async resign(userId: string, id: string): Promise<GameDto> {
    const game = await this.findOwn(userId, id);
    if (game.status === 'finished')
      throw new ConflictException(ErrorCode.GameFinished);
    const { chess } = replay(game.initialFen, game.moves);
    game.result = game.userColor === 'w' ? '0-1' : '1-0';
    game.termination = 'resignation';
    game.status = 'finished';
    game.finishedAt = new Date();
    game.pgn = buildPgn(chess, game.initialFen, game.result);
    const saved = await this.games.save(game);
    await this.recordFinished(saved);
    return toDto(saved);
  }

  async saveReview(
    userId: string,
    id: string,
    dto: SaveReviewDto,
  ): Promise<GameDto> {
    const game = await this.findOwn(userId, id);
    if (game.status !== 'finished')
      throw new ConflictException(ErrorCode.GameNotFinished);
    if (
      dto.classes.length !== game.moves.length ||
      dto.evals.length !== game.moves.length
    ) {
      throw new BadRequestException(ErrorCode.ReviewLengthMismatch);
    }
    if (dto.bestMoves && dto.bestMoves.length !== game.moves.length) {
      throw new BadRequestException(ErrorCode.ReviewLengthMismatch);
    }
    game.review = {
      depth: dto.depth,
      accuracyWhite: round1(dto.accuracyWhite),
      accuracyBlack: round1(dto.accuracyBlack),
      classes: dto.classes,
      evals: dto.evals,
    };
    const saved = await this.games.save(game);
    // Ошибки и зевки пользователя — в очередь повторения
    if (dto.bestMoves) {
      await this.reviews.addGameMoves(
        userId,
        saved,
        dto.classes,
        dto.bestMoves,
      );
    }
    return toDto(saved);
  }

  async list(
    userId: string,
    q: ListQueryDto = {},
  ): Promise<{ items: GameSummary[]; total: number }> {
    const qb = this.games
      .createQueryBuilder('g')
      .where('g.user_id = :userId', { userId });
    if (q.status) qb.andWhere('g.status = :status', { status: q.status });
    if (q.level) qb.andWhere('g.engine_level = :level', { level: q.level });
    if (q.reviewed !== undefined) {
      qb.andWhere(q.reviewed ? 'g.review IS NOT NULL' : 'g.review IS NULL');
    }
    if (q.outcome === 'win')
      qb.andWhere(WIN_SQL.replace(/user_color|result/g, 'g.$&'));
    if (q.outcome === 'loss')
      qb.andWhere(LOSS_SQL.replace(/user_color|result/g, 'g.$&'));
    if (q.outcome === 'draw') qb.andWhere(`g.result = '1/2-1/2'`);
    const [rows, total] = await qb
      .orderBy('g.created_at', 'DESC')
      .addOrderBy('g.id', 'ASC')
      .take(q.limit ?? 20)
      .skip(q.offset ?? 0)
      .getManyAndCount();
    return { items: rows.map(toSummary), total };
  }

  async get(userId: string, id: string): Promise<GameDto> {
    return toDto(await this.findOwn(userId, id));
  }

  async remove(userId: string, id: string): Promise<void> {
    const res = await this.games.delete({ id, userId });
    if (!res.affected) throw new NotFoundException(ErrorCode.GameNotFound);
  }

  /** Доигранная партия: опыт и активность. Короткие партии опыта не дают. */
  private async recordFinished(game: Game): Promise<void> {
    const won =
      (game.userColor === 'w' && game.result === '1-0') ||
      (game.userColor === 'b' && game.result === '0-1');
    const xp =
      game.moves.length >= MIN_PLIES_FOR_XP
        ? 5 + (won ? game.engineLevel * 2 : 0)
        : 0;
    await this.activity.record(game.userId, { games: 1, xp });
  }

  /** Чужая партия неотличима от несуществующей — 404. */
  private async findOwn(userId: string, id: string): Promise<Game> {
    const game = await this.games.findOne({ where: { id, userId } });
    if (!game) throw new NotFoundException(ErrorCode.GameNotFound);
    return game;
  }
}

const MIN_PLIES_FOR_XP = 10;

function buildPgn(chess: Chess, initialFen: string, result: string): string {
  chess.setHeader('Event', 'ChessPath');
  chess.setHeader('Site', 'ChessPath');
  chess.setHeader('Result', result);
  if (initialFen !== DEFAULT_POSITION) {
    chess.setHeader('SetUp', '1');
    chess.setHeader('FEN', initialFen);
  }
  return chess.pgn();
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function toDto(g: Game): GameDto {
  return {
    id: g.id,
    engineLevel: g.engineLevel,
    userColor: g.userColor,
    initialFen: g.initialFen,
    moves: g.moves,
    pgn: g.pgn,
    result: g.result,
    termination: g.termination,
    status: g.status,
    review: g.review,
    createdAt: g.createdAt.toISOString(),
    updatedAt: g.updatedAt.toISOString(),
    finishedAt: g.finishedAt ? g.finishedAt.toISOString() : null,
  };
}

function toSummary(g: Game): GameSummary {
  const accuracy = g.review
    ? g.userColor === 'w'
      ? g.review.accuracyWhite
      : g.review.accuracyBlack
    : null;
  return {
    id: g.id,
    engineLevel: g.engineLevel,
    userColor: g.userColor,
    result: g.result,
    termination: g.termination,
    status: g.status,
    moveCount: g.moves.length,
    initialFen: g.initialFen,
    accuracy,
    createdAt: g.createdAt.toISOString(),
    finishedAt: g.finishedAt ? g.finishedAt.toISOString() : null,
  };
}
