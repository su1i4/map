import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { EnvConfig } from '../config/env.validation';
import {
  Payment,
  PromoCode,
  PromoRedemption,
  Subscription,
  UsageCounter,
} from './billing.entity';
import { BillingController, PromoAdminController } from './billing.controller';
import { BillingEnabledGuard } from './billing-enabled.guard';
import { BillingService } from './billing.service';
import { LimitsService } from './limits.service';
import { PromoAdminService } from './promo-admin.service';
import { MockPaymentProvider } from './providers/mock.provider';
import { PAYMENT_PROVIDER } from './providers/payment-provider';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Subscription,
      Payment,
      PromoCode,
      PromoRedemption,
      UsageCounter,
    ]),
  ],
  controllers: [BillingController, PromoAdminController],
  providers: [
    LimitsService,
    BillingService,
    PromoAdminService,
    BillingEnabledGuard,
    {
      provide: PAYMENT_PROVIDER,
      inject: [ConfigService],
      // Реальный провайдер подключается здесь по PAYMENT_PROVIDER
      useFactory: (config: ConfigService<EnvConfig, true>) =>
        new MockPaymentProvider(
          config.get('PAYMENT_WEBHOOK_SECRET', { infer: true }),
          config.get('FRONTEND_URL', { infer: true }),
        ),
    },
  ],
  exports: [LimitsService],
})
export class BillingModule {}
