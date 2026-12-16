/**
 * Абстракция платёжного провайдера. Реальный провайдер (банк/агрегатор) подключается
 * новой реализацией этого интерфейса — остальной код биллинга не меняется.
 */
export interface CheckoutRequest {
  paymentId: string;
  amount: number;
  currency: string;
  description: string;
  /** Куда вернуть пользователя после оплаты */
  returnUrl: string;
}

export interface CheckoutResult {
  providerPaymentId: string;
  /** Страница оплаты провайдера */
  checkoutUrl: string;
}

export interface WebhookEvent {
  providerPaymentId: string;
  status: 'succeeded' | 'failed' | 'canceled';
}

export interface PaymentProvider {
  readonly name: string;
  createCheckout(req: CheckoutRequest): Promise<CheckoutResult>;
  /** Проверяет подпись и разбирает уведомление. Неверная подпись — null. */
  parseWebhook(
    headers: Record<string, string | string[] | undefined>,
    rawBody: Buffer,
  ): WebhookEvent | null;
}

export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');
