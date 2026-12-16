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
import {
  NextPuzzleDto,
  OnboardingChooseDto,
  PuzzleIdParamDto,
  PuzzleMoveDto,
} from './dto/puzzles.dto';
import { PlacementService } from './placement.service';
import { PuzzlesService } from './puzzles.service';

@Controller('puzzles')
export class PuzzlesController {
  constructor(private readonly puzzles: PuzzlesService) {}

  @Post('next')
  @HttpCode(HttpStatus.OK)
  next(@CurrentUser() user: AuthenticatedUser, @Body() dto: NextPuzzleDto) {
    return this.puzzles.next(user.id, dto, user.role);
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

  @Post('review/:puzzleId/start')
  @HttpCode(HttpStatus.OK)
  startReview(
    @CurrentUser() user: AuthenticatedUser,
    @Param() p: PuzzleIdParamDto,
  ) {
    return this.puzzles.startReview(user.id, p.puzzleId);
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

@Controller('onboarding')
export class OnboardingController {
  constructor(private readonly placement: PlacementService) {}

  @Get()
  state(@CurrentUser() user: AuthenticatedUser) {
    return this.placement.state(user.id);
  }

  @Post('choose')
  @HttpCode(HttpStatus.OK)
  choose(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: OnboardingChooseDto,
  ) {
    return this.placement.choose(user.id, dto.path);
  }

  @Post('placement/start')
  @HttpCode(HttpStatus.OK)
  start(@CurrentUser() user: AuthenticatedUser) {
    return this.placement.start(user.id);
  }

  @Post('placement/next')
  @HttpCode(HttpStatus.OK)
  next(@CurrentUser() user: AuthenticatedUser) {
    return this.placement.next(user.id);
  }
}
