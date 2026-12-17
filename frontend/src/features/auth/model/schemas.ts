import { z } from "zod";

/**
 * Те же правила, что на бэке (RegisterDto/LoginDto).
 * Сообщения — коды ошибок: текст на нужном языке подставляет форма (catalog.errors).
 */
const email = z.string().trim().min(1, "EMAIL_REQUIRED").max(254, "INVALID_EMAIL").pipe(z.email("INVALID_EMAIL"));

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "INVALID_PASSWORD").max(128, "PASSWORD_TOO_LONG"),
});

export const registerSchema = z
  .object({
    displayName: z.string().trim().min(2, "INVALID_DISPLAY_NAME").max(50, "INVALID_DISPLAY_NAME"),
    email,
    password: z
      .string()
      .min(8, "PASSWORD_TOO_SHORT")
      .max(128, "PASSWORD_TOO_LONG")
      .regex(/\p{L}/u, "PASSWORD_TOO_WEAK")
      .regex(/\d/, "PASSWORD_TOO_WEAK"),
    confirmPassword: z.string().min(1, "CONFIRM_REQUIRED"),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "PASSWORDS_MISMATCH",
  });

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
