import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { ErrorCode } from '../common/error-codes';
import type { EnvConfig } from '../config/env.validation';
import { UserRole } from '../users/user.entity';
import { BillingEnabledGuard } from './billing-enabled.guard';
import { BillingService } from './billing.service';
import {
  CheckoutDto,
  CreatePromoDto,
  MockCompleteDto,
  PromoCheckDto,
  PromoRedeemDto,
  UpdatePromoDto,
} from './dto/billing.dto';
import { LimitsService } from './limits.service';
import { PromoAdminService } from './promo-admin.service';

@Controller('billing')
export class BillingController {
  constructor(
    private readonly billing: BillingService,
    private readonly limits: LimitsService,
    private readonly config: ConfigService<EnvConfig, true>,
  ) {}

  /** Включены ли тарифы — фронт по нему прячет страницы оплаты. */
  @Public()
  @Get('status')
  status() {
    return { enabled: this.limits.enabled() };
  }

  @Public()
  @UseGuards(BillingEnabledGuard)
  @Get('plans')
  plans() {
    return this.billing.plans();
  }

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.billing.me(user.id, user.role);
  }

  @UseGuards(BillingEnabledGuard)
  @Get('payments')
  payments(@CurrentUser() user: AuthenticatedUser) {
    return this.billing.payments(user.id);
  }

  @UseGuards(BillingEnabledGuard)
  @Get('payments/:id')
  payment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.billing.payment(user.id, id);
  }

  @UseGuards(BillingEnabledGuard)
  @Post('checkout')
  @HttpCode(HttpStatus.OK)
  checkout(@CurrentUser() user: AuthenticatedUser, @Body() dto: CheckoutDto) {
    return this.billing.checkout(user.id, dto.period, dto.promoCode);
  }

  @UseGuards(BillingEnabledGuard)
  @Post('promo/check')
  @HttpCode(HttpStatus.OK)
  checkPromo(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: PromoCheckDto,
  ) {
    return this.billing.checkPromo(user.id, dto.code, dto.period ?? 'month');
  }

  @UseGuards(BillingEnabledGuard)
  @Post('promo/redeem')
  @HttpCode(HttpStatus.OK)
  redeem(@CurrentUser() user: AuthenticatedUser, @Body() dto: PromoRedeemDto) {
    return this.billing.redeemDays(user.id, dto.code);
  }

  /** Списать один разбор партии из дневного лимита — перед запуском разбора движком. */
  @Post('usage/review')
  @HttpCode(HttpStatus.OK)
  useReview(@CurrentUser() user: AuthenticatedUser) {
    return this.limits.consume(user.id, 'reviews', user.role);
  }

  /** Уведомление платёжного провайдера (подпись проверяется провайдером). */
  @Public()
  @UseGuards(BillingEnabledGuard)
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  webhook(@Req() req: RawBodyRequest<Request>) {
    return this.billing.webhook(req.headers, req.rawBody);
  }

  /** Только для тестового провайдера — кнопка «Оплатить» на странице-заглушке. */
  @UseGuards(BillingEnabledGuard)
  @Post('mock/:id/complete')
  @HttpCode(HttpStatus.OK)
  mockComplete(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MockCompleteDto,
  ) {
    if (this.config.get('PAYMENT_PROVIDER', { infer: true }) !== 'mock') {
      throw new NotFoundException(ErrorCode.PaymentNotFound);
    }
    return this.billing.mockComplete(user.id, id, dto.status);
  }
}

@Controller('admin/promo')
@Roles(UserRole.Admin)
@UseGuards(BillingEnabledGuard)
export class PromoAdminController {
  constructor(private readonly promos: PromoAdminService) {}

  @Get()
  list() {
    return this.promos.list();
  }

  @Post()
  create(@Body() dto: CreatePromoDto) {
    return this.promos.create(dto);
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdatePromoDto) {
    return this.promos.update(id, dto);
  }
}
