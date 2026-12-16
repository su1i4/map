"use client";

import { useEffect, type ReactNode } from "react";
import { bootstrapSession, initSessionSync } from "../api/session-api";

export function SessionProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    const cleanup = initSessionSync();
    void bootstrapSession();
    return cleanup;
  }, []);

  return <>{children}</>;
}
