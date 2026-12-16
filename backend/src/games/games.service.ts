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
  DEFAULT_POSITION,
  IllegalMoveError,
  outcome,
  replay,
  validatePosition,
} from '../chess/chess-utils';
import { ErrorCode } from '../common/error-codes';
import { CreateGameDto, SaveReviewDto } from './dto/games.dto';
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
    return toDto(await this.games.save(game));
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
    return toDto(await this.games.save(game));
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
    game.review = {
      depth: dto.depth,
      accuracyWhite: round1(dto.accuracyWhite),
      accuracyBlack: round1(dto.accuracyBlack),
      classes: dto.classes,
      evals: dto.evals,
    };
    return toDto(await this.games.save(game));
  }

  async list(
    userId: string,
    limit = 20,
    offset = 0,
  ): Promise<{ items: GameSummary[]; total: number }> {
    const [rows, total] = await this.games.findAndCount({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: limit,
      skip: offset,
    });
    return { items: rows.map(toSummary), total };
  }

  async get(userId: string, id: string): Promise<GameDto> {
    return toDto(await this.findOwn(userId, id));
  }

  async remove(userId: string, id: string): Promise<void> {
    const res = await this.games.delete({ id, userId });
    if (!res.affected) throw new NotFoundException(ErrorCode.GameNotFound);
  }

  /** Чужая партия неотличима от несуществующей — 404. */
  private async findOwn(userId: string, id: string): Promise<Game> {
    const game = await this.games.findOne({ where: { id, userId } });
    if (!game) throw new NotFoundException(ErrorCode.GameNotFound);
    return game;
  }
}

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
