"use client";

import Link from "next/link";
import { useSessionStore } from "@/entities/session";
import { cn } from "@/shared/lib/cn";

const linkBase =
  "inline-flex h-10 items-center rounded-xl px-4 text-sm font-semibold transition-colors";

export function LandingActions() {
  const status = useSessionStore((s) => s.status);

  if (status === "authenticated") {
    return (
      <Link href="/dashboard" className={cn(linkBase, "bg-brand-600 text-white hover:bg-brand-700")}>
        Мой кабинет
      </Link>
    );
  }
  return (
    <div className={cn("flex items-center gap-2", status === "loading" && "invisible")}>
      <Link href="/login" className={cn(linkBase, "text-ink hover:bg-brand-50")}>
        Войти
      </Link>
      <Link href="/register" className={cn(linkBase, "bg-brand-600 text-white hover:bg-brand-700")}>
        Начать
      </Link>
    </div>
  );
}
