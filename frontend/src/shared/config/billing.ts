/**
 * Тарифы и оплата. Пока выключены: всё бесплатно, страницы оплаты и промокодов скрыты.
 * Включается вместе с бэкендом: NEXT_PUBLIC_BILLING_ENABLED=true здесь и BILLING_ENABLED=true в backend/.env
 * (значение подставляется при сборке — после смены нужен `npm run build`).
 */
export const BILLING_ENABLED = process.env.NEXT_PUBLIC_BILLING_ENABLED === "true";
