import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PuzzleAttempt, UserPuzzleRating } from './puzzle-attempt.entity';
import { DailyPuzzle, Puzzle, PuzzleThemeCount } from './puzzle.entity';
import { BillingModule } from '../billing/billing.module';
import { PlacementTest } from '../progress/progress.entity';
import { ProgressModule } from '../progress/progress.module';
import { PlacementService } from './placement.service';
import { OnboardingController, PuzzlesController } from './puzzles.controller';
import { PuzzlesService } from './puzzles.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Puzzle,
      PuzzleThemeCount,
      DailyPuzzle,
      PuzzleAttempt,
      UserPuzzleRating,
      PlacementTest,
    ]),
    ProgressModule,
    BillingModule,
  ],
  controllers: [PuzzlesController, OnboardingController],
  providers: [PuzzlesService, PlacementService],
})
export class PuzzlesModule {}
