"use client";

import type { ReactNode } from "react";
import { useSessionStore } from "@/entities/session";
import { ErrorAlert } from "@/shared/ui/alert";

/** Админка: только администратор и контент-менеджер (сервер всё равно проверяет роль). */
export function StaffGate({ children }: { children: ReactNode }) {
  const role = useSessionStore((s) => s.user?.role);
  if (role !== "admin" && role !== "content_manager") {
    return <ErrorAlert>Раздел доступен только администраторам и контент-менеджерам.</ErrorAlert>;
  }
  return <>{children}</>;
}
