import { z } from "zod";

export const minPasswordLength = 8;
export const maxPasswordLength = 128;

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Введите корректный email.")),
  password: z.string().min(1, "Введите пароль.").max(maxPasswordLength, "Пароль слишком длинный."),
});

export const signUpSchema = signInSchema.extend({
  name: z.string().trim().min(1, "Введите отображаемое имя.")
    .refine((name) => !name.includes("\0"), "Удалите недопустимый символ из отображаемого имени."),
  password: signInSchema.shape.password.min(minPasswordLength, "Пароль должен содержать не менее 8 символов."),
});
