import { z } from "zod";

import { isoDateSchema } from "@/lib/academic/validation";

export const TEACHER_STATUSES = ["active", "inactive", "on_leave"] as const;
export type TeacherStatus = (typeof TEACHER_STATUSES)[number];

export const teacherStatusSchema = z.enum(TEACHER_STATUSES, {
  error: "Select a valid teacher status.",
});

const employeeIdSchema = z
  .string()
  .trim()
  .min(2, "Employee ID must be at least 2 characters.")
  .max(30, "Employee ID must be at most 30 characters.")
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9/-]{1,29}$/,
    "Use letters, numbers, hyphens, or slashes only.",
  )
  .transform((value) => value.toUpperCase())
  .nullable();

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(72, "Password must be at most 72 characters.")
  .regex(/[a-zA-Z]/, "Password must contain at least one letter.")
  .regex(/[0-9]/, "Password must contain at least one number.");

const teacherBaseSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Teacher name must be at least 2 characters.")
    .max(120, "Teacher name must be at most 120 characters."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Enter a valid email address.")),
  employeeId: employeeIdSchema,
  phone: z
    .string()
    .trim()
    .max(30, "Phone number must be at most 30 characters.")
    .nullable(),
  address: z
    .string()
    .trim()
    .max(300, "Address must be at most 300 characters.")
    .nullable(),
  qualification: z
    .string()
    .trim()
    .max(120, "Qualification must be at most 120 characters.")
    .nullable(),
  joiningDate: isoDateSchema.nullable(),
});

export const teacherDetailsSchema = teacherBaseSchema;

export const createTeacherSchema = teacherBaseSchema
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

export const updateTeacherStatusSchema = z.object({
  teacherId: z.uuid("The selected teacher is invalid."),
  status: teacherStatusSchema,
});

export type TeacherDetailsInput = z.infer<typeof teacherDetailsSchema>;
export type CreateTeacherInput = z.infer<typeof createTeacherSchema>;
export type UpdateTeacherStatusInput = z.infer<
  typeof updateTeacherStatusSchema
>;
