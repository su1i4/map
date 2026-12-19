import { CanActivate, Injectable, NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../common/error-codes';
import { LimitsService } from './limits.service';

/** Эндпоинты оплаты и промокодов существуют, только когда тарифы включены (BILLING_ENABLED). */
@Injectable()
export class BillingEnabledGuard implements CanActivate {
  constructor(private readonly limits: LimitsService) {}

  canActivate(): boolean {
    if (!this.limits.enabled())
      throw new NotFoundException(ErrorCode.BillingDisabled);
    return true;
  }
}
