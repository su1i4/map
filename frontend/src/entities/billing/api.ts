import { apiFetch } from "@/shared/api/client";

export type PlanPeriod = "month" | "year";

export interface PlanInfo {
  period: PlanPeriod;
  days: number;
  price: number;
  currency: "KGS";
}

export interface FreeLimits {
  puzzlesPerDay: number;
  reviewsPerDay: number;
  favorites: number;
  collections: number;
}

export interface BillingMe {
  plan: "free" | "premium";
  premiumUntil: string | null;
  staff: boolean;
  limits: {
    puzzlesPerDay: number | null;
    reviewsPerDay: number | null;
    favorites: number;
    collections: number;
    premiumLessons: boolean;
  };
  usage: { puzzles: number; reviews: number };
}

export interface PaymentInfo {
  id: string;
  period: PlanPeriod;
  amount: number;
  currency: string;
  status: "pending" | "succeeded" | "failed" | "canceled";
  createdAt: string;
  paidAt: string | null;
}

export type PromoCheck =
  | { kind: "percent"; value: number; price: number; finalPrice: number }
  | { kind: "days"; value: number };

export interface PromoAdmin {
  id: string;
  code: string;
  kind: "percent" | "days";
  value: number;
  maxUses: number | null;
  used: number;
  expiresAt: string | null;
  active: boolean;
  createdAt: string;
}

export const billingApi = {
  plans: () => apiFetch<{ plans: PlanInfo[]; free: FreeLimits }>("/billing/plans", { auth: false }),
  me: () => apiFetch<BillingMe>("/billing/me"),
  payments: () => apiFetch<PaymentInfo[]>("/billing/payments"),
  payment: (id: string) => apiFetch<PaymentInfo>(`/billing/payments/${id}`),
  checkout: (period: PlanPeriod, promoCode?: string) =>
    apiFetch<{ paymentId: string; checkoutUrl: string | null; status: "pending" | "succeeded"; premiumUntil: string | null }>(
      "/billing/checkout",
      { method: "POST", body: { period, promoCode: promoCode || undefined } },
    ),
  checkPromo: (code: string, period: PlanPeriod) =>
    apiFetch<PromoCheck>("/billing/promo/check", { method: "POST", body: { code, period } }),
  redeem: (code: string) =>
    apiFetch<{ premiumUntil: string }>("/billing/promo/redeem", { method: "POST", body: { code } }),
  useReview: () => apiFetch<{ used: number; limit: number | null }>("/billing/usage/review", { method: "POST" }),
  mockComplete: (id: string, status: "succeeded" | "canceled") =>
    apiFetch<{ status: string; premiumUntil: string | null }>(`/billing/mock/${id}/complete`, {
      method: "POST",
      body: { status },
    }),
};

export const promoAdminApi = {
  list: () => apiFetch<PromoAdmin[]>("/admin/promo"),
  create: (body: { code: string; kind: "percent" | "days"; value: number; maxUses?: number; expiresAt?: string }) =>
    apiFetch<PromoAdmin>("/admin/promo", { method: "POST", body }),
  update: (id: string, body: { active?: boolean }) =>
    apiFetch<PromoAdmin>(`/admin/promo/${id}`, { method: "PATCH", body }),
};

/** Ошибки, при которых пользователю стоит предложить Premium */
export const UPGRADE_CODES = new Set(["PREMIUM_REQUIRED", "DAILY_LIMIT_REACHED"]);
