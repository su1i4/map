"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useSessionStore } from "@/entities/session";
import { ErrorAlert } from "@/shared/ui/alert";

/** Админка: только администратор и контент-менеджер (сервер всё равно проверяет роль). */
export function StaffGate({ children }: { children: ReactNode }) {
  const role = useSessionStore((s) => s.user?.role);
  const t = useTranslations("nav");
  if (role !== "admin" && role !== "content_manager") {
    return <ErrorAlert>{t("staffOnly")}</ErrorAlert>;
  }
  return <>{children}</>;
}
