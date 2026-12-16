"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useSessionStore } from "@/entities/session";
import { FullScreenLoader } from "@/shared/ui/full-screen-loader";

/** Закрытые страницы: гостя отправляем на вход с возвратом обратно. */
export function AuthGate({ children }: { children: ReactNode }) {
  const status = useSessionStore((s) => s.status);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "guest") {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [status, router, pathname]);

  if (status !== "authenticated") return <FullScreenLoader />;
  return <>{children}</>;
}
