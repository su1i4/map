"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { login } from "@/entities/session";
import { Button } from "@/shared/ui/button";
import { ErrorAlert } from "@/shared/ui/alert";
import { TextField } from "@/shared/ui/text-field";
import { applyServerErrors, type FormError } from "../model/apply-server-errors";
import { loginSchema, type LoginValues } from "../model/schemas";
import { useFormTexts } from "../model/use-form-texts";
import { useRedirectTarget } from "../model/use-redirect-target";

export function LoginForm() {
  const router = useRouter();
  const target = useRedirectTarget();
  const [formError, setFormError] = useState<FormError | null>(null);
  const t = useTranslations("auth");
  const tx = useFormTexts();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await login(values);
      router.replace(target);
    } catch (e) {
      setFormError(applyServerErrors(e, setError, ["email", "password"]));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {formError && <ErrorAlert>{tx.form(formError)}</ErrorAlert>}
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="you@example.com"
        error={tx.field(errors.email?.message)}
        {...register("email")}
      />
      <TextField
        label={t("password")}
        type="password"
        autoComplete="current-password"
        error={tx.field(errors.password?.message)}
        {...register("password")}
      />
      <Button type="submit" fullWidth loading={isSubmitting} className="mt-2">
        {t("signIn")}
      </Button>
      <p className="text-center text-sm text-muted">
        {t("noAccount")}{" "}
        <Link
          href={target === "/dashboard" ? "/register" : `/register?next=${encodeURIComponent(target)}`}
          className="font-semibold text-brand-600 hover:underline"
        >
          {t("signUp")}
        </Link>
      </p>
    </form>
  );
}
