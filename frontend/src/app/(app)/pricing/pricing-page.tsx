"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { billingApi, type BillingMe, type FreeLimits, type PlanInfo, type PlanPeriod, type PromoCheck } from "@/entities/billing/api";
import { ApiError } from "@/shared/api/errors";
import { cn } from "@/shared/lib/cn";
import { useLocaleTag } from "@/i18n/use-locale-tag";
import { useErrorText } from "@/shared/lib/messages";
import { Button } from "@/shared/ui/button";
import { ErrorAlert } from "@/shared/ui/alert";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";

export function PricingPage() {
  const router = useRouter();
  const [plans, setPlans] = useState<{ plans: PlanInfo[]; free: FreeLimits } | null>(null);
  const [me, setMe] = useState<BillingMe | null>(null);
  const [period, setPeriod] = useState<PlanPeriod>("year");
  const [promo, setPromo] = useState("");
  const [promoInfo, setPromoInfo] = useState<PromoCheck | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const t = useTranslations("billing");
  const errText = useErrorText();
  const tag = useLocaleTag();

  useEffect(() => {
    let alive = true;
    Promise.all([billingApi.plans(), billingApi.me()])
      .then(([p, m]) => {
        if (!alive) return;
        setPlans(p);
        setMe(m);
      })
      .catch((e) => alive && setError(e instanceof ApiError ? e.code : "UNKNOWN_ERROR"));
    return () => {
      alive = false;
    };
  }, []);

  const fail = (e: unknown) => setError(e instanceof ApiError ? e.code : "UNKNOWN_ERROR");

  const applyPromo = async () => {
    if (!promo.trim()) return;
    setBusy("promo");
    setError(null);
    try {
      const info = await billingApi.checkPromo(promo, period);
      if (info.kind === "days") {
        const res = await billingApi.redeem(promo);
        router.push(`/billing?granted=${encodeURIComponent(res.premiumUntil)}`);
        return;
      }
      setPromoInfo(info);
    } catch (e) {
      setPromoInfo(null);
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const buy = async () => {
    setBusy("buy");
    setError(null);
    try {
      const res = await billingApi.checkout(period, promoInfo ? promo : undefined);
      if (res.checkoutUrl) {
        // Страница оплаты провайдера (сейчас — тестовая заглушка)
        window.location.assign(res.checkoutUrl);
      } else {
        router.push(`/billing?payment=${res.paymentId}`);
      }
    } catch (e) {
      fail(e);
      setBusy(null);
    }
  };

  if (!plans && !error) return <FullScreenLoader />;
  const plan = plans?.plans.find((p) => p.period === period);
  const month = plans?.plans.find((p) => p.period === "month");
  const yearSaving =
    month && plans ? Math.round(100 - (plans.plans.find((p) => p.period === "year")!.price / (month.price * 12)) * 100) : 0;
  const finalPrice = promoInfo?.kind === "percent" && plan ? Math.round((plan.price * (100 - promoInfo.value)) / 100) : plan?.price;
  const f = plans?.free;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6" data-testid="pricing">
      <div className="text-center">
        <h1 className="text-3xl font-bold tracking-tight text-ink">ChessPath Premium</h1>
        <p className="mt-2 text-muted">{t("pricingSubtitle")}</p>
        {me?.plan === "premium" && (
          <p className="mt-3 inline-block rounded-full bg-gold/20 px-4 py-1 text-sm font-semibold text-ink" data-testid="already-premium">
            {me.staff
              ? t("staffAccess")
              : t("activeUntil", { date: new Date(me.premiumUntil!).toLocaleDateString(tag) })}
          </p>
        )}
      </div>
      {error && <ErrorAlert>{errText(error)}</ErrorAlert>}

      {f && (
        <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-2xl border border-line bg-card p-6">
            <h2 className="text-xl font-bold text-ink">Free</h2>
            <p className="mt-1 text-3xl font-bold text-ink">{t("freePrice")}</p>
            <ul className="mt-4 flex flex-col gap-2 text-sm text-ink">
              <Feature>{t("fLessons")}</Feature>
              <Feature>{t("fPuzzles", { n: f.puzzlesPerDay })}</Feature>
              <Feature>{t("fReviews", { n: f.reviewsPerDay })}</Feature>
              <Feature>{t("fPlay")}</Feature>
              <Feature>{t("fFavorites", { fav: f.favorites, coll: f.collections })}</Feature>
            </ul>
          </section>
          <section className="rounded-2xl border-2 border-gold bg-card p-6 shadow-md">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-ink">Premium 👑</h2>
              <div className="flex rounded-xl bg-line/50 p-1 text-sm" role="radiogroup" aria-label={t("period")}>
                {(["month", "year"] as PlanPeriod[]).map((p) => (
                  <button
                    key={p}
                    role="radio"
                    aria-checked={period === p}
                    data-testid={`period-${p}`}
                    onClick={() => {
                      setPeriod(p);
                      setPromoInfo(null);
                    }}
                    className={cn("rounded-lg px-3 py-1 font-semibold", period === p ? "bg-card text-ink shadow-sm" : "text-muted")}
                  >
                    {p === "month" ? t("month") : t("yearSave", { pct: yearSaving })}
                  </button>
                ))}
              </div>
            </div>
            <p className="mt-1 text-3xl font-bold text-ink" data-testid="price">
              {finalPrice !== plan?.price && <span className="mr-2 text-lg text-muted line-through">{plan?.price}</span>}
              {t("priceLine", { price: finalPrice ?? 0 })}
              <span className="text-base font-medium text-muted">{t("perPeriod", { period })}</span>
            </p>
            <ul className="mt-4 flex flex-col gap-2 text-sm text-ink">
              <Feature>{t("pAllCourses")}</Feature>
              <Feature>{t("pPuzzles")}</Feature>
              <Feature>{t("pReviews")}</Feature>
              <Feature>{t("pFavorites")}</Feature>
            </ul>
            <form
              className="mt-5 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void applyPromo();
              }}
            >
              <input
                value={promo}
                onChange={(e) => {
                  setPromo(e.target.value);
                  setPromoInfo(null);
                }}
                placeholder={t("promo")}
                aria-label={t("promo")}
                maxLength={40}
                data-testid="promo-input"
                className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-paper px-3 text-sm uppercase text-ink"
              />
              <Button type="submit" variant="secondary" loading={busy === "promo"} disabled={!promo.trim()} data-testid="promo-apply">
                {t("apply")}
              </Button>
            </form>
            {promoInfo?.kind === "percent" && (
              <p className="mt-2 text-sm font-semibold text-brand-700" data-testid="promo-ok">
                {t("promoApplied", { pct: promoInfo.value })}
              </p>
            )}
            <Button className="mt-4 h-12 w-full text-base" onClick={() => void buy()} loading={busy === "buy"} data-testid="buy">
              {finalPrice === 0 ? t("getFree") : t("buyFor", { price: finalPrice ?? 0 })}
            </Button>
            <p className="mt-2 text-center text-xs text-muted">{t("oneTime")}</p>
          </section>
        </div>
      )}
    </div>
  );
}

function Feature({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2">
      <span className="text-brand-600" aria-hidden>
        ✓
      </span>
      <span>{children}</span>
    </li>
  );
}
