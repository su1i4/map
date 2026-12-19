"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useSessionStore } from "@/entities/session";
import { cn } from "@/shared/lib/cn";

// Без display: его задаёт каждая ссылка (cn не сливает конфликтующие классы)
const linkBase = "h-10 items-center rounded-xl px-4 text-sm font-semibold transition-colors";

export function LandingActions() {
  const status = useSessionStore((s) => s.status);
  const t = useTranslations("nav");
  const ta = useTranslations("auth");

  if (status === "authenticated") {
    return (
      <Link href="/dashboard" className={cn(linkBase, "inline-flex bg-brand-600 text-white hover:bg-brand-700")}>
        {t("myDashboard")}
      </Link>
    );
  }
  return (
    <div className={cn("flex items-center gap-2", status === "loading" && "invisible")}>
      {/* На телефоне «Войти» есть в первом экране («У меня есть аккаунт») — в шапке не помещается */}
      <Link href="/login" className={cn(linkBase, "hidden text-ink hover:bg-brand-50 sm:inline-flex")}>
        {ta("signIn")}
      </Link>
      <Link href="/register" className={cn(linkBase, "inline-flex bg-brand-600 text-white hover:bg-brand-700")}>
        {t("start")}
      </Link>
    </div>
  );
}
