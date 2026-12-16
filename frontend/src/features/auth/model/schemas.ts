import { z } from "zod";

/** Те же правила, что на бэке (RegisterDto/LoginDto). */
const email = z
  .string()
  .trim()
  .min(1, "Введите email")
  .max(254, "Некорректный email")
  .pipe(z.email("Некорректный email"));

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Введите пароль").max(128, "Пароль слишком длинный"),
});

export const registerSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(2, "Имя должно быть от 2 до 50 символов")
      .max(50, "Имя должно быть от 2 до 50 символов"),
    email,
    password: z
      .string()
      .min(8, "Пароль должен быть не короче 8 символов")
      .max(128, "Пароль слишком длинный (максимум 128 символов)")
      .regex(/\p{L}/u, "Пароль должен содержать буквы и цифры")
      .regex(/\d/, "Пароль должен содержать буквы и цифры"),
    confirmPassword: z.string().min(1, "Повторите пароль"),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Пароли не совпадают",
  });

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
