"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useSessionStore } from "@/entities/session";
import { useRedirectTarget } from "@/features/auth/model/use-redirect-target";
import { Spinner } from "@/shared/ui/spinner";

/** Страницы входа/регистрации: авторизованного сразу уводим дальше. */
export function GuestGate({ children }: { children: ReactNode }) {
  const status = useSessionStore((s) => s.status);
  const router = useRouter();
  const target = useRedirectTarget();

  useEffect(() => {
    if (status === "authenticated") router.replace(target);
  }, [status, router, target]);

  if (status !== "guest") {
    return (
      <div className="grid h-64 place-items-center text-brand-600">
        <Spinner className="size-7" />
      </div>
    );
  }
  return <>{children}</>;
}
