import { createHmac, timingSafeEqual } from 'node:crypto';
import type {
  CheckoutRequest,
  CheckoutResult,
  PaymentProvider,
  WebhookEvent,
} from './payment-provider';

export const MOCK_SIGNATURE_HEADER = 'x-mock-signature';

/**
 * Тестовый провайдер: страница оплаты — наша же (/billing/mock-checkout),
 * уведомление подписывается HMAC-SHA256 секретом PAYMENT_WEBHOOK_SECRET, как у настоящих провайдеров.
 */
export class MockPaymentProvider implements PaymentProvider {
  readonly name = 'mock';

  constructor(
    private readonly secret: string,
    private readonly frontendUrl: string,
  ) {}

  createCheckout(req: CheckoutRequest): Promise<CheckoutResult> {
    const providerPaymentId = `mock_${req.paymentId}`;
    const url = new URL('/billing/mock-checkout', this.frontendUrl);
    url.searchParams.set('payment', req.paymentId);
    return Promise.resolve({ providerPaymentId, checkoutUrl: url.toString() });
  }

  sign(rawBody: Buffer | string): string {
    return createHmac('sha256', this.secret).update(rawBody).digest('hex');
  }

  parseWebhook(
    headers: Record<string, string | string[] | undefined>,
    rawBody: Buffer,
  ): WebhookEvent | null {
    const got = headers[MOCK_SIGNATURE_HEADER];
    if (typeof got !== 'string' || !/^[0-9a-f]{64}$/.test(got)) return null;
    const expected = Buffer.from(this.sign(rawBody), 'hex');
    if (!timingSafeEqual(expected, Buffer.from(got, 'hex'))) return null;
    let body: unknown;
    try {
      body = JSON.parse(rawBody.toString('utf8'));
    } catch {
      return null;
    }
    const b = body as Record<string, unknown>;
    if (
      typeof b.paymentId !== 'string' ||
      !['succeeded', 'failed', 'canceled'].includes(b.status as string)
    ) {
      return null;
    }
    return {
      providerPaymentId: b.paymentId,
      status: b.status as WebhookEvent['status'],
    };
  }
}
