"use client";

import { useTranslations } from "next-intl";
import { useSessionStore } from "@/entities/session";

export function Greeting() {
  const user = useSessionStore((s) => s.user);
  const t = useTranslations("dashboard");
  return (
    <h1 className="text-3xl font-bold tracking-tight text-ink">
      {t("hello", { name: user?.displayName ?? t("player") })}
    </h1>
  );
}
