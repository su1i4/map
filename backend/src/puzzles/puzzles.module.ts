import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PuzzleAttempt, UserPuzzleRating } from './puzzle-attempt.entity';
import { DailyPuzzle, Puzzle, PuzzleThemeCount } from './puzzle.entity';
import { PuzzlesController } from './puzzles.controller';
import { PuzzlesService } from './puzzles.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Puzzle,
      PuzzleThemeCount,
      DailyPuzzle,
      PuzzleAttempt,
      UserPuzzleRating,
    ]),
  ],
  controllers: [PuzzlesController],
  providers: [PuzzlesService],
})
export class PuzzlesModule {}
