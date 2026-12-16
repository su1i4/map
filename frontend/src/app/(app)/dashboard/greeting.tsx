"use client";

import { useSessionStore } from "@/entities/session";

export function Greeting() {
  const user = useSessionStore((s) => s.user);
  return (
    <h1 className="text-3xl font-bold tracking-tight text-ink">
      Привет, {user?.displayName ?? "игрок"} 👋
    </h1>
  );
}
