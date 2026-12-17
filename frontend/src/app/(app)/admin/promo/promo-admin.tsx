"use client";

import { useEffect, useState } from "react";
import { promoAdminApi, type PromoAdmin } from "@/entities/billing/api";
import { useSessionStore } from "@/entities/session";
import { ApiError } from "@/shared/api/errors";
import { cn } from "@/shared/lib/cn";
import { useErrorText } from "@/shared/lib/messages";
import { Button } from "@/shared/ui/button";
import { ErrorAlert } from "@/shared/ui/alert";

export function PromoAdminPage() {
  const errorMessage = useErrorText();
  const role = useSessionStore((s) => s.user?.role);
  const [items, setItems] = useState<PromoAdmin[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ code: "", kind: "percent" as "percent" | "days", value: "20", maxUses: "", expiresAt: "" });
  const [busy, setBusy] = useState(false);
  const fail = (e: unknown) => setError(errorMessage(e instanceof ApiError ? e.code : "UNKNOWN_ERROR"));

  useEffect(() => {
    if (role !== "admin") return;
    let alive = true;
    promoAdminApi
      .list()
      .then((r) => alive && setItems(r))
      .catch((e) => alive && setError(errorMessage(e instanceof ApiError ? e.code : "UNKNOWN_ERROR")));
    return () => {
      alive = false;
    };
  }, [role, errorMessage]);

  if (role !== "admin") return <ErrorAlert>Раздел доступен только администраторам.</ErrorAlert>;

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const p = await promoAdminApi.create({
        code: form.code,
        kind: form.kind,
        value: Number(form.value),
        maxUses: form.maxUses ? Number(form.maxUses) : undefined,
        expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59`).toISOString() : undefined,
      });
      setItems((l) => [p, ...(l ?? [])]);
      setForm({ ...form, code: "" });
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (p: PromoAdmin) => {
    try {
      const u = await promoAdminApi.update(p.id, { active: !p.active });
      setItems((l) => l?.map((x) => (x.id === p.id ? u : x)) ?? null);
    } catch (e) {
      fail(e);
    }
  };

  const input = "h-10 rounded-lg border border-line bg-card px-3 text-sm text-ink";
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-3xl font-bold tracking-tight text-ink">Промокоды</h1>
      {error && <ErrorAlert>{error}</ErrorAlert>}
      <form
        className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-card p-4"
        onSubmit={(e) => {
          e.preventDefault();
          void create();
        }}
      >
        <label className="flex flex-col gap-1 text-xs text-muted">
          Код
          <input
            className={cn(input, "uppercase")}
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            data-testid="promo-code"
            required
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">
          Вид
          <select
            className={input}
            value={form.kind}
            onChange={(e) => setForm({ ...form, kind: e.target.value as "percent" | "days" })}
            data-testid="promo-kind"
          >
            <option value="percent">Скидка, %</option>
            <option value="days">Бесплатные дни</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">
          {form.kind === "percent" ? "Скидка, %" : "Дней"}
          <input
            className={cn(input, "w-24")}
            type="number"
            min={1}
            max={form.kind === "percent" ? 100 : undefined}
            value={form.value}
            onChange={(e) => setForm({ ...form, value: e.target.value })}
            data-testid="promo-value"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">
          Лимит использований
          <input
            className={cn(input, "w-28")}
            type="number"
            min={1}
            value={form.maxUses}
            placeholder="без лимита"
            onChange={(e) => setForm({ ...form, maxUses: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">
          Действует до
          <input className={input} type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
        </label>
        <Button type="submit" loading={busy} disabled={!form.code.trim()} data-testid="promo-create">
          Создать
        </Button>
      </form>
      <div className="overflow-x-auto rounded-2xl border border-line bg-card">
        <table className="w-full text-sm" data-testid="promo-table">
          <thead className="text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-2">Код</th>
              <th className="px-4 py-2">Что даёт</th>
              <th className="px-4 py-2">Использовано</th>
              <th className="px-4 py-2">До</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {(items ?? []).map((p) => (
              <tr key={p.id} className={cn(!p.active && "opacity-50")}>
                <td className="px-4 py-2 font-mono font-semibold text-ink">{p.code}</td>
                <td className="px-4 py-2">{p.kind === "percent" ? `−${p.value}%` : `+${p.value} дн. Premium`}</td>
                <td className="px-4 py-2 tabular-nums">
                  {p.used}
                  {p.maxUses !== null ? ` / ${p.maxUses}` : ""}
                </td>
                <td className="px-4 py-2">{p.expiresAt ? new Date(p.expiresAt).toLocaleDateString("ru-RU") : "—"}</td>
                <td className="px-4 py-2 text-right">
                  <button className="text-xs font-semibold text-brand-600 hover:underline" onClick={() => void toggle(p)}>
                    {p.active ? "Выключить" : "Включить"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {items?.length === 0 && <p className="p-4 text-sm text-muted">Промокодов пока нет</p>}
      </div>
    </div>
  );
}
