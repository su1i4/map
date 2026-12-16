"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { register as registerUser } from "@/entities/session";
import { Button } from "@/shared/ui/button";
import { ErrorAlert } from "@/shared/ui/alert";
import { TextField } from "@/shared/ui/text-field";
import { applyServerErrors } from "../model/apply-server-errors";
import { registerSchema, type RegisterValues } from "../model/schemas";
import { useRedirectTarget } from "../model/use-redirect-target";

export function RegisterForm() {
  const router = useRouter();
  const target = useRedirectTarget();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { displayName: "", email: "", password: "", confirmPassword: "" },
  });

  const onSubmit = handleSubmit(async ({ displayName, email, password }) => {
    setFormError(null);
    try {
      await registerUser({ displayName, email, password });
      // Новичка сначала спрашиваем об уровне, потом ведём туда, куда он шёл
      router.replace(`/onboarding?next=${encodeURIComponent(target)}`);
    } catch (e) {
      setFormError(
        applyServerErrors(e, setError, ["displayName", "email", "password"]),
      );
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {formError && <ErrorAlert>{formError}</ErrorAlert>}
      <TextField
        label="Имя"
        autoComplete="nickname"
        placeholder="Как к вам обращаться"
        error={errors.displayName?.message}
        {...register("displayName")}
      />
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
        autoComplete="new-password"
        hint="Минимум 8 символов, буквы и цифры"
        error={errors.password?.message}
        {...register("password")}
      />
      <TextField
        label="Повторите пароль"
        type="password"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register("confirmPassword")}
      />
      <Button type="submit" fullWidth loading={isSubmitting} className="mt-2">
        Создать аккаунт
      </Button>
      <p className="text-center text-sm text-muted">
        Уже есть аккаунт?{" "}
        <Link
          href={target === "/dashboard" ? "/login" : `/login?next=${encodeURIComponent(target)}`}
          className="font-semibold text-brand-600 hover:underline"
        >
          Войти
        </Link>
      </p>
    </form>
  );
}
