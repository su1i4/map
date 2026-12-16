import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  CollectionDto,
  FavoriteDtoIn,
  FavoritesCheckQueryDto,
  FavoritesQueryDto,
  HistoryPuzzlesQueryDto,
  ReviewAnswerDto,
  ReviewQueueQueryDto,
  SeenDto,
} from './dto/progress.dto';
import { FavoritesService } from './favorites.service';
import { ProgressService } from './progress.service';
import { ReviewsService } from './reviews.service';

@Controller('progress')
export class ProgressController {
  constructor(private readonly progress: ProgressService) {}

  @Get('overview')
  overview(@CurrentUser() user: AuthenticatedUser) {
    return this.progress.overview(user.id);
  }

  @Get('achievements/unseen')
  unseen(@CurrentUser() user: AuthenticatedUser) {
    return this.progress.unseenAchievements(user.id);
  }

  @Post('achievements/seen')
  @HttpCode(HttpStatus.NO_CONTENT)
  seen(@CurrentUser() user: AuthenticatedUser, @Body() dto: SeenDto) {
    return this.progress.markSeen(user.id, dto.codes);
  }
}

@Controller('history')
export class HistoryController {
  constructor(private readonly progress: ProgressService) {}

  @Get('puzzles')
  puzzles(
    @CurrentUser() user: AuthenticatedUser,
    @Query() q: HistoryPuzzlesQueryDto,
  ) {
    return this.progress.puzzleHistory(user.id, q);
  }

  @Get('lessons')
  lessons(@CurrentUser() user: AuthenticatedUser) {
    return this.progress.lessonHistory(user.id);
  }
}

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get('queue')
  queue(
    @CurrentUser() user: AuthenticatedUser,
    @Query() q: ReviewQueueQueryDto,
  ) {
    return this.reviews.queue(user.id, q.limit);
  }

  @Get('summary')
  summary(@CurrentUser() user: AuthenticatedUser) {
    return this.reviews.summary(user.id);
  }

  @Post(':id/answer')
  @HttpCode(HttpStatus.OK)
  answer(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewAnswerDto,
  ) {
    return this.reviews.answer(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.reviews.remove(user.id, id);
  }
}

@Controller()
export class FavoritesController {
  constructor(private readonly favorites: FavoritesService) {}

  @Get('favorites')
  list(@CurrentUser() user: AuthenticatedUser, @Query() q: FavoritesQueryDto) {
    return this.favorites.list(user.id, q);
  }

  @Get('favorites/check')
  check(
    @CurrentUser() user: AuthenticatedUser,
    @Query() q: FavoritesCheckQueryDto,
  ) {
    return this.favorites.check(user.id, q.kind, q.ids);
  }

  @Post('favorites')
  add(@CurrentUser() user: AuthenticatedUser, @Body() dto: FavoriteDtoIn) {
    return this.favorites.add(user.id, dto.kind, dto.refId, user.role);
  }

  @Delete('favorites/:kind/:refId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() user: AuthenticatedUser, @Param() p: FavoriteDtoIn) {
    return this.favorites.remove(user.id, p.kind, p.refId);
  }

  @Get('collections')
  collections(@CurrentUser() user: AuthenticatedUser) {
    return this.favorites.collectionsList(user.id);
  }

  @Post('collections')
  createCollection(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CollectionDto,
  ) {
    return this.favorites.createCollection(user.id, dto.name, user.role);
  }

  @Patch('collections/:id')
  renameCollection(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CollectionDto,
  ) {
    return this.favorites.renameCollection(user.id, id, dto.name);
  }

  @Delete('collections/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeCollection(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.favorites.removeCollection(user.id, id);
  }

  @Put('collections/:id/items/:favoriteId')
  @HttpCode(HttpStatus.NO_CONTENT)
  addItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('favoriteId', ParseUUIDPipe) favoriteId: string,
  ) {
    return this.favorites.addToCollection(user.id, id, favoriteId);
  }

  @Delete('collections/:id/items/:favoriteId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('favoriteId', ParseUUIDPipe) favoriteId: string,
  ) {
    return this.favorites.removeFromCollection(user.id, id, favoriteId);
  }
}
