"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { login } from "@/entities/session";
import { Button } from "@/shared/ui/button";
import { ErrorAlert } from "@/shared/ui/alert";
import { TextField } from "@/shared/ui/text-field";
import { applyServerErrors } from "../model/apply-server-errors";
import { loginSchema, type LoginValues } from "../model/schemas";
import { useRedirectTarget } from "../model/use-redirect-target";

export function LoginForm() {
  const router = useRouter();
  const target = useRedirectTarget();
  const [formError, setFormError] = useState<string | null>(null);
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
      {formError && <ErrorAlert>{formError}</ErrorAlert>}
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="you@example.com"
        error={errors.email?.message}
        {...register("email")}
      />
      <TextField
        label="Пароль"
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register("password")}
      />
      <Button type="submit" fullWidth loading={isSubmitting} className="mt-2">
        Войти
      </Button>
      <p className="text-center text-sm text-muted">
        Нет аккаунта?{" "}
        <Link
          href={target === "/dashboard" ? "/register" : `/register?next=${encodeURIComponent(target)}`}
          className="font-semibold text-brand-600 hover:underline"
        >
          Зарегистрироваться
        </Link>
      </p>
    </form>
  );
}
