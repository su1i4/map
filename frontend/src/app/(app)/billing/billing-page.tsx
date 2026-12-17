"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { billingApi, type BillingMe, type PaymentInfo } from "@/entities/billing/api";
import { ApiError } from "@/shared/api/errors";
import { cn } from "@/shared/lib/cn";
import { useLocaleTag } from "@/i18n/use-locale-tag";
import { useErrorText } from "@/shared/lib/messages";
import { Button } from "@/shared/ui/button";
import { ErrorAlert } from "@/shared/ui/alert";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";

const STATUS_CLS: Record<PaymentInfo["status"], string> = {
  pending: "bg-gold/20 text-ink",
  succeeded: "bg-brand-100 text-brand-700",
  failed: "bg-danger-bg text-danger",
  canceled: "bg-paper text-muted",
};

export function BillingPage() {
  const params = useSearchParams();
  const paymentId = params.get("payment");
  const granted = params.get("granted");
  const [me, setMe] = useState<BillingMe | null>(null);
  const [payments, setPayments] = useState<PaymentInfo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const t = useTranslations("billing");
  const errText = useErrorText();
  const tag = useLocaleTag();

  const load = async () => {
    const [m, p] = await Promise.all([billingApi.me(), billingApi.payments()]);
    setMe(m);
    setPayments(p);
  };

  useEffect(() => {
    let alive = true;
    Promise.all([billingApi.me(), billingApi.payments()])
      .then(([m, p]) => {
        if (!alive) return;
        setMe(m);
        setPayments(p);
      })
      .catch((e) => alive && setError(e instanceof ApiError ? e.code : "UNKNOWN_ERROR"));
    return () => {
      alive = false;
    };
  }, []);

  const redeem = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await billingApi.redeem(code);
      setNotice(t("promoActivated", { date: new Date(res.premiumUntil).toLocaleDateString(tag) }));
      setCode("");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.code : "UNKNOWN_ERROR");
    } finally {
      setBusy(false);
    }
  };

  if (!me && !error) return <FullScreenLoader />;
  const current = paymentId ? payments.find((p) => p.id === paymentId) : null;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5" data-testid="billing">
      <h1 className="text-3xl font-bold tracking-tight text-ink">{t("billingTitle")}</h1>
      {current && (
        <div
          role="status"
          data-testid="payment-result"
          data-status={current.status}
          className={cn(
            "rounded-2xl border p-4",
            current.status === "succeeded" ? "border-brand-500/40 bg-brand-50" : "border-line bg-card",
          )}
        >
          <p className="font-semibold text-ink">
            {current.status === "succeeded"
              ? t("paidOk")
              : current.status === "pending"
                ? t("paidPending")
                : t("paidFailed")}
          </p>
        </div>
      )}
      {granted && !current && (
        <p className="rounded-2xl border border-brand-500/40 bg-brand-50 p-4 font-semibold text-ink" role="status">
          {t("promoActivated", { date: new Date(granted).toLocaleDateString(tag) })}
        </p>
      )}
      {notice && (
        <p className="rounded-2xl border border-brand-500/40 bg-brand-50 p-4 font-semibold text-ink" role="status">
          {notice}
        </p>
      )}
      {error && <ErrorAlert>{errText(error)}</ErrorAlert>}

      {me && (
        <section className="rounded-2xl border border-line bg-card p-5" data-testid="plan-card" data-plan={me.plan}>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("plan")}</p>
          <p className="mt-1 text-2xl font-bold text-ink">
            {me.plan === "premium" ? t("premium") : t("free")}
          </p>
          <p className="text-sm text-muted">
            {me.staff
              ? t("staffAll")
              : me.premiumUntil
                ? t("validUntil", {
                    date: new Date(me.premiumUntil).toLocaleDateString(tag, { day: "numeric", month: "long", year: "numeric" }),
                  })
                : t("freeDesc")}
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Usage label={t("usagePuzzles")} used={me.usage.puzzles} limit={me.limits.puzzlesPerDay} />
            <Usage label={t("usageReviews")} used={me.usage.reviews} limit={me.limits.reviewsPerDay} />
          </div>
          {me.plan === "free" ? (
            <Link
              href="/pricing"
              className="mt-4 inline-flex h-11 items-center rounded-xl bg-ink px-5 font-semibold text-white hover:bg-ink/90"
            >
              {t("goPremium")}
            </Link>
          ) : (
            !me.staff && (
              <Link href="/pricing" className="mt-4 inline-block text-sm font-semibold text-brand-600 hover:underline">
                {t("extend")}
              </Link>
            )
          )}
        </section>
      )}

      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-ink">{t("daysPromo")}</h2>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void redeem();
          }}
        >
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            maxLength={40}
            placeholder={t("daysPromoPlaceholder")}
            aria-label={t("promo")}
            data-testid="redeem-input"
            className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-paper px-3 text-sm uppercase text-ink"
          />
          <Button type="submit" variant="secondary" loading={busy} disabled={!code.trim()} data-testid="redeem">
            {t("activate")}
          </Button>
        </form>
        <p className="mt-2 text-xs text-muted">{t("percentHint")}</p>
      </section>

      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold text-ink">{t("payments")}</h2>
        {payments.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{t("noPayments")}</p>
        ) : (
          <ul className="mt-3 divide-y divide-line" data-testid="payments">
            {payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", STATUS_CLS[p.status])}>
                  {t(`status.${p.status}`)}
                </span>
                <span className="font-medium text-ink">{t("premiumFor", { period: p.period })}</span>
                <span className="text-muted">
                  {p.currency === "KGS" ? t("priceLine", { price: p.amount }) : `${p.amount} ${p.currency}`}
                </span>
                <span className="ml-auto text-xs text-muted">{new Date(p.createdAt).toLocaleString(tag, { dateStyle: "short", timeStyle: "short" })}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Usage({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  const t = useTranslations("billing");
  return (
    <div className="rounded-xl bg-paper p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="text-lg font-semibold tabular-nums text-ink">
        {used}
        {limit !== null ? t("usageOf", { limit }) : t("unlimited")}
      </p>
      {limit !== null && (
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
          <div
            className={cn("h-full rounded-full", used >= limit ? "bg-danger" : "bg-brand-500")}
            style={{ width: `${Math.min(100, (used / limit) * 100)}%` }}
          />
        </div>
      )}
    </div>
  );
}
