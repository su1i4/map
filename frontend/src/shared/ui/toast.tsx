"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Минимальный тост: show("Скопировано") → исчезает через 2 секунды. */
export function useToast() {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((text: string) => {
    if (timer.current) clearTimeout(timer.current);
    setMessage(text);
    timer.current = setTimeout(() => setMessage(null), 2000);
  }, []);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const node = message ? (
    <div
      role="status"
      className="fixed bottom-5 left-1/2 z-40 -translate-x-1/2 rounded-xl bg-ink px-4 py-2 text-sm font-medium text-white shadow-lg"
    >
      {message}
    </div>
  ) : null;
  return { show, node };
}
