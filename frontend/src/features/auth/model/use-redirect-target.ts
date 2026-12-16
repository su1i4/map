"use client";

import { useSearchParams } from "next/navigation";
import { safeRedirectPath } from "@/shared/lib/safe-redirect";

export function useRedirectTarget(): string {
  const params = useSearchParams();
  return safeRedirectPath(params.get("next"));
}
