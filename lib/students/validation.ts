import { z } from "zod";

import { isoDateSchema } from "@/lib/academic/validation";

export const STUDENT_STATUSES = [
  "active",
  "inactive",
  "graduated",
  "transferred",
] as const;

export type StudentStatus = (typeof STUDENT_STATUSES)[number];

export const studentStatusSchema = z.enum(STUDENT_STATUSES, {
  error: "Select a valid student status.",
});

const admissionNumberSchema = z
  .string()
  .trim()
  .min(2, "Admission number must be at least 2 characters.")
  .max(30, "Admission number must be at most 30 characters.")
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

const studentBaseSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Student name must be at least 2 characters.")
    .max(120, "Student name must be at most 120 characters."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Enter a valid email address.")),
  admissionNumber: admissionNumberSchema,
  classId: z.uuid("Select a valid class.").nullable(),
  sectionId: z.uuid("Select a valid section.").nullable(),
  dateOfBirth: isoDateSchema.nullable(),
  admissionDate: isoDateSchema,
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
});

type StudentBaseInput = z.infer<typeof studentBaseSchema>;

function validateStudentRelationships(
  data: StudentBaseInput,
  ctx: z.RefinementCtx,
) {
  if (data.dateOfBirth && data.dateOfBirth >= data.admissionDate) {
    ctx.addIssue({
      code: "custom",
      path: ["dateOfBirth"],
      message: "Date of birth must be before the admission date.",
    });
  }

  if (data.sectionId && !data.classId) {
    ctx.addIssue({
      code: "custom",
      path: ["classId"],
      message: "Select a class before selecting a section.",
    });
  }
}

export const studentDetailsSchema =
  studentBaseSchema.superRefine(validateStudentRelationships);

export const createStudentSchema = studentBaseSchema
  .extend({
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Confirm the password."),
  })
  .superRefine((data, ctx) => {
    validateStudentRelationships(data, ctx);

    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "Passwords do not match.",
      });
    }
  });

export const updateStudentStatusSchema = z.object({
  studentId: z.uuid("The selected student is invalid."),
  status: studentStatusSchema,
});

export type StudentDetailsInput = z.infer<typeof studentDetailsSchema>;
export type CreateStudentInput = z.infer<typeof createStudentSchema>;
export type UpdateStudentStatusInput = z.infer<
  typeof updateStudentStatusSchema
>;
