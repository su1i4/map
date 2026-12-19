import { NextResponse, type NextRequest } from "next/server";
import { BILLING_ENABLED } from "@/shared/config/billing";

/**
 * Пока тарифы выключены, страниц оплаты нет: отдаём настоящий 404 (а не 200 со страницей «не найдено»,
 * как было бы при notFound() внутри потоковой отрисовки).
 */
export function proxy(req: NextRequest) {
  if (BILLING_ENABLED) return NextResponse.next();
  return NextResponse.rewrite(new URL("/_not-found", req.url));
}

export const config = {
  matcher: ["/pricing", "/billing", "/billing/:path*", "/admin/promo"],
};
