import { z } from "zod";

import { normalizeSchoolId, normalizeUsername } from "./school-id";

export const signInSchema = z.object({
  schoolId: z
    .string()
    .trim()
    .min(1, "School ID is required.")
    .max(64, "School ID is too long.")
    .transform(normalizeSchoolId),
  username: z
    .string()
    .trim()
    .min(1, "Username is required.")
    .max(255, "Username is too long.")
    .transform(normalizeUsername),
  password: z.string().min(1, "Password is required.").max(72),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required.").max(72),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters.")
      .max(72, "New password must be at most 72 characters.")
      .regex(/[a-zA-Z]/, "New password must contain at least one letter.")
      .regex(/[0-9]/, "New password must contain at least one number."),
    confirmPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ["newPassword"],
    message: "New password must be different from current password.",
  });

export type SignInInput = z.infer<typeof signInSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
