"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { logout, useSessionStore } from "@/entities/session";
import { LocaleSwitcher } from "@/features/locale-switcher";
import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/lib/cn";
import { Logo } from "@/shared/ui/logo";
import { BILLING_ENABLED } from "@/shared/config/billing";

const NAV = [
  { href: "/learn", key: "learn" },
  { href: "/puzzles", key: "puzzles" },
  { href: "/play", key: "play" },
  { href: "/analysis", key: "analysis" },
  { href: "/editor", key: "editor" },
  { href: "/progress", key: "progress" },
] as const;

export function AppHeader() {
  const user = useSessionStore((s) => s.user);
  const router = useRouter();
  const pathname = usePathname();
  const [leaving, setLeaving] = useState(false);
  const t = useTranslations("nav");
  const ta = useTranslations("auth");

  const onLogout = async () => {
    setLeaving(true);
    try {
      await logout();
    } finally {
      router.replace("/login");
    }
  };

  return (
    <header className="sticky top-0 z-10 border-b border-line bg-paper/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Logo href="/dashboard" />
          <nav className="hidden items-center gap-1 md:flex" aria-label={t("sections")}>
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-sm font-medium",
                  pathname.startsWith(item.href) ? "bg-brand-100 text-brand-700" : "text-muted hover:text-ink",
                )}
              >
                {t(item.key)}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-3">
          <LocaleSwitcher className="hidden sm:block" />
          <LocaleSwitcher compact className="sm:hidden" />
          {BILLING_ENABLED && (
            <Link
              href="/billing"
              className="hidden rounded-full bg-gold/20 px-3 py-1 text-xs font-semibold text-ink hover:bg-gold/30 sm:inline"
              data-testid="premium-link"
            >
              👑 Premium
            </Link>
          )}
          {BILLING_ENABLED && user?.role === "admin" && (
            <Link href="/admin/promo" className="hidden text-sm font-medium text-muted hover:text-ink lg:inline">
              {t("promo")}
            </Link>
          )}
          {(user?.role === "admin" || user?.role === "content_manager") && (
            <Link href="/admin/learn" className="hidden text-sm font-medium text-muted hover:text-ink sm:inline" data-testid="admin-link">
              {t("admin")}
            </Link>
          )}
          {user && (
            <span className="hidden max-w-[180px] truncate text-sm font-medium text-muted sm:inline">
              {user.displayName}
            </span>
          )}
          <Button variant="secondary" onClick={onLogout} loading={leaving} className="h-9 px-4 text-sm">
            {ta("signOut")}
          </Button>
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto px-4 pb-2 md:hidden" aria-label={t("sections")}>
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium",
              pathname.startsWith(item.href) ? "bg-brand-100 text-brand-700" : "text-muted",
            )}
          >
            {t(item.key)}
          </Link>
        ))}
      </nav>
    </header>
  );
}
