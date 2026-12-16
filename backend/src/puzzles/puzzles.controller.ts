import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { NextPuzzleDto, PuzzleMoveDto } from './dto/puzzles.dto';
import { PuzzlesService } from './puzzles.service';

@Controller('puzzles')
export class PuzzlesController {
  constructor(private readonly puzzles: PuzzlesService) {}

  @Post('next')
  @HttpCode(HttpStatus.OK)
  next(@CurrentUser() user: AuthenticatedUser, @Body() dto: NextPuzzleDto) {
    return this.puzzles.next(user.id, dto);
  }

  @Get('daily')
  daily(@CurrentUser() user: AuthenticatedUser) {
    return this.puzzles.daily(user.id);
  }

  @Post('daily/start')
  @HttpCode(HttpStatus.OK)
  startDaily(@CurrentUser() user: AuthenticatedUser) {
    return this.puzzles.startDaily(user.id);
  }

  @Get('themes')
  themes() {
    return this.puzzles.themes();
  }

  @Get('me')
  stats(@CurrentUser() user: AuthenticatedUser) {
    return this.puzzles.stats(user.id);
  }

  @Post('attempts/:id/move')
  @HttpCode(HttpStatus.OK)
  move(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: PuzzleMoveDto,
  ) {
    return this.puzzles.move(user.id, id, dto.ply, dto.uci);
  }

  @Post('attempts/:id/hint')
  @HttpCode(HttpStatus.OK)
  hint(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.puzzles.hint(user.id, id);
  }

  @Post('attempts/:id/give-up')
  @HttpCode(HttpStatus.OK)
  giveUp(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.puzzles.giveUp(user.id, id);
  }
}
