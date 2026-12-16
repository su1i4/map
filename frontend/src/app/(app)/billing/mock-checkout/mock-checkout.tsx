"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { billingApi, type PaymentInfo } from "@/entities/billing/api";
import { ApiError } from "@/shared/api/errors";
import { errorMessage } from "@/shared/lib/messages";
import { Button } from "@/shared/ui/button";
import { ErrorAlert } from "@/shared/ui/alert";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";

/**
 * Страница-заглушка платёжного провайдера (PAYMENT_PROVIDER=mock).
 * С реальным провайдером пользователь уходит на его страницу оплаты.
 */
export function MockCheckout() {
  const id = useSearchParams().get("payment") ?? "";
  const router = useRouter();
  const [payment, setPayment] = useState<PaymentInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    billingApi
      .payment(id)
      .then((p) => alive && setPayment(p))
      .catch((e) => alive && setError(errorMessage(e instanceof ApiError ? e.code : "UNKNOWN_ERROR")));
    return () => {
      alive = false;
    };
  }, [id]);

  const complete = async (status: "succeeded" | "canceled") => {
    setBusy(status);
    try {
      await billingApi.mockComplete(id, status);
      router.replace(`/billing?payment=${id}`);
    } catch (e) {
      setError(errorMessage(e instanceof ApiError ? e.code : "UNKNOWN_ERROR"));
      setBusy(null);
    }
  };

  if (!payment && !error) return <FullScreenLoader />;
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-4 py-10" data-testid="mock-checkout">
      <p className="rounded-xl bg-gold/20 px-3 py-2 text-center text-xs font-semibold text-ink">
        Тестовый режим оплаты — деньги не списываются
      </p>
      {error && <ErrorAlert>{error}</ErrorAlert>}
      {payment && (
        <section className="rounded-2xl border border-line bg-card p-6 text-center">
          <p className="text-sm text-muted">ChessPath Premium · {payment.period === "month" ? "1 месяц" : "1 год"}</p>
          <p className="mt-2 text-4xl font-bold text-ink">{payment.amount} сом</p>
          {payment.status === "pending" ? (
            <div className="mt-6 flex flex-col gap-2">
              <Button className="h-12" onClick={() => void complete("succeeded")} loading={busy === "succeeded"} data-testid="mock-pay">
                Оплатить
              </Button>
              <Button variant="ghost" onClick={() => void complete("canceled")} loading={busy === "canceled"} data-testid="mock-cancel">
                Отменить
              </Button>
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted">Платёж уже завершён</p>
          )}
        </section>
      )}
    </div>
  );
}
