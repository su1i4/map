import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PositionsController } from './positions.controller';
import { PositionsService } from './positions.service';
import { SavedPosition } from './saved-position.entity';

@Module({
  imports: [TypeOrmModule.forFeature([SavedPosition])],
  controllers: [PositionsController],
  providers: [PositionsService],
})
export class PositionsModule {}
