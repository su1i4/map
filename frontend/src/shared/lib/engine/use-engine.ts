"use client";

import { useEffect, useState } from "react";
import { UciEngine } from "./engine";
import { createWorkerTransport } from "./worker-transport";

export type EngineStatus = "loading" | "ready" | "error";

/**
 * Свой экземпляр Stockfish на компонент: создаётся при монтировании, гасится при уходе со страницы.
 * restart() — пересоздать после ошибки.
 */
export function useEngine(): {
  engine: UciEngine | null;
  status: EngineStatus;
  restart: () => void;
} {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ engine: UciEngine | null; status: EngineStatus }>({
    engine: null,
    status: "loading",
  });

  useEffect(() => {
    let alive = true;
    let engine: UciEngine;
    try {
      engine = new UciEngine(createWorkerTransport());
    } catch {
      queueMicrotask(() => alive && setState({ engine: null, status: "error" }));
      return;
    }
    queueMicrotask(() => alive && setState({ engine, status: "loading" }));
    engine.ready().then(
      () => alive && setState({ engine, status: "ready" }),
      () => alive && setState({ engine: null, status: "error" }),
    );
    return () => {
      alive = false;
      engine.destroy();
    };
  }, [attempt]);

  return {
    ...state,
    restart: () => {
      setState({ engine: null, status: "loading" });
      setAttempt((n) => n + 1);
    },
  };
}
