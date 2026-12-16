import type { ReactNode } from "react";

export function ErrorAlert({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-danger/20 bg-danger-bg px-4 py-3 text-sm text-danger"
    >
      {children}
    </div>
  );
}
