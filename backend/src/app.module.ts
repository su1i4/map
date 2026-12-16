import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { BillingModule } from './billing/billing.module';
import { EnvConfig, envValidationSchema } from './config/env.validation';
import { buildDataSourceOptions } from './database/typeorm-options';
import { HealthController } from './health/health.controller';
import { LearnModule } from './learn/learn.module';
import { GamesModule } from './games/games.module';
import { PositionsModule } from './positions/positions.module';
import { ProgressModule } from './progress/progress.module';
import { PuzzlesModule } from './puzzles/puzzles.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: process.env.NODE_ENV === 'test' ? '.env.test' : '.env',
      validationSchema: envValidationSchema,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvConfig, true>) =>
        buildDataSourceOptions(config.get('DATABASE_URL', { infer: true })),
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvConfig, true>) => [
        {
          name: 'default',
          ttl: 60_000,
          limit: config.get('GLOBAL_RATE_LIMIT', { infer: true }),
        },
      ],
    }),
    UsersModule,
    AuthModule,
    GamesModule,
    PositionsModule,
    PuzzlesModule,
    LearnModule,
    ProgressModule,
    BillingModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
