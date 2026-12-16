"use client";

import type { ReactNode } from "react";
import type { UciEngine } from "@/shared/lib/engine/engine";
import { useEngine, type EngineStatus } from "@/shared/lib/engine/use-engine";

/** Движок поднимается, только когда этот компонент смонтирован. */
export function WithEngine({ children }: { children: (engine: UciEngine | null, status: EngineStatus) => ReactNode }) {
  const { engine, status } = useEngine();
  return <>{children(engine, status)}</>;
}
