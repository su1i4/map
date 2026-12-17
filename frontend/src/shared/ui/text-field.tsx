"use client";

import { forwardRef, useId, useState, type InputHTMLAttributes } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/shared/lib/cn";

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(
  function TextField({ label, error, hint, type = "text", className, id, ...rest }, ref) {
    const autoId = useId();
    const inputId = id ?? autoId;
    const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;
    const [visible, setVisible] = useState(false);
    const t = useTranslations("nav");
    const tc = useTranslations("common");
    const isPassword = type === "password";

    return (
      <div className={cn("flex flex-col gap-1.5", className)}>
        <label htmlFor={inputId} className="text-sm font-medium text-ink">
          {label}
        </label>
        <div className="relative">
          <input
            ref={ref}
            id={inputId}
            type={isPassword && visible ? "text" : type}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={cn(
              "h-11 w-full rounded-xl border bg-card px-3.5 text-[15px] text-ink outline-none transition",
              "placeholder:text-muted/60 focus:border-brand-500 focus:ring-4 focus:ring-brand-100",
              isPassword && "pr-20",
              error ? "border-danger focus:border-danger focus:ring-danger-bg" : "border-line",
            )}
            {...rest}
          />
          {isPassword && (
            <button
              type="button"
              onClick={() => setVisible((v) => !v)}
              className="absolute inset-y-0 right-2 my-auto h-8 rounded-lg px-2.5 text-xs font-medium text-muted hover:bg-brand-50 hover:text-ink"
              aria-label={visible ? t("hidePassword") : t("showPassword")}
            >
              {visible ? tc("hide") : t("show")}
            </button>
          )}
        </div>
        {error ? (
          <p id={`${inputId}-error`} className="text-sm text-danger">
            {error}
          </p>
        ) : hint ? (
          <p id={`${inputId}-hint`} className="text-xs text-muted">
            {hint}
          </p>
        ) : null}
      </div>
    );
  },
);
