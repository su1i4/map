import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ActivityService } from './activity.service';
import { FavoritesService } from './favorites.service';
import {
  FavoritesController,
  HistoryController,
  ProgressController,
  ReviewsController,
} from './progress.controller';
import {
  Collection,
  CollectionItem,
  Favorite,
  PlacementTest,
  ReviewItem,
  UserAchievement,
  UserActivityDay,
} from './progress.entity';
import { ProgressService } from './progress.service';
import { ReviewsService } from './reviews.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      UserActivityDay,
      UserAchievement,
      ReviewItem,
      Favorite,
      Collection,
      CollectionItem,
      PlacementTest,
    ]),
  ],
  controllers: [
    ProgressController,
    HistoryController,
    ReviewsController,
    FavoritesController,
  ],
  providers: [
    ActivityService,
    ReviewsService,
    FavoritesService,
    ProgressService,
  ],
  exports: [ActivityService, ReviewsService],
})
export class ProgressModule {}
