import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LearnAdminService } from './admin/learn-admin.service';
import { LearnAdminController, LearnController } from './learn.controller';
import { Course, Lesson, LessonProgress, UserStats } from './learn.entity';
import { LearnService } from './learn.service';
import { BillingModule } from '../billing/billing.module';
import { ProgressModule } from '../progress/progress.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Course, Lesson, LessonProgress, UserStats]),
    ProgressModule,
    BillingModule,
  ],
  controllers: [LearnController, LearnAdminController],
  providers: [LearnService, LearnAdminService],
})
export class LearnModule {}
