import { z } from "zod";

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(72, "Password must be at most 72 characters.")
  .regex(/[a-zA-Z]/, "Password must contain at least one letter.")
  .regex(/[0-9]/, "Password must contain at least one number.");

export const parentProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Parent name must be at least 2 characters.")
    .max(120, "Parent name must be at most 120 characters."),
  phone: z
    .string()
    .trim()
    .max(30, "Phone number must be at most 30 characters.")
    .nullable(),
  occupation: z
    .string()
    .trim()
    .max(120, "Occupation must be at most 120 characters.")
    .nullable(),
  address: z
    .string()
    .trim()
    .max(300, "Address must be at most 300 characters.")
    .nullable(),
});

export const createParentSchema = parentProfileSchema
  .extend({
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Confirm the password."),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "Passwords do not match.",
      });
    }
  });

export type ParentProfileInput = z.infer<typeof parentProfileSchema>;
export type CreateParentInput = z.infer<typeof createParentSchema>;
