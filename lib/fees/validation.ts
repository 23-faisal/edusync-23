import { z } from "zod";

import { isoDateSchema } from "@/lib/academic/validation";
import { FEE_FREQUENCIES } from "@/lib/fees/constants";

export const feeCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Fee category name must be at least 2 characters.")
    .max(120, "Fee category name must be at most 120 characters."),
  description: z
    .string()
    .trim()
    .max(500, "Description must be at most 500 characters.")
    .nullable(),
  isActive: z.boolean(),
});

export type FeeCategoryInput = z.infer<typeof feeCategorySchema>;

export const feeStructureSchema = z.object({
  categoryId: z.uuid("Select a valid fee category."),
  academicSessionId: z.uuid("Select a valid academic session."),
  classId: z.uuid("Select a valid class.").nullable(),
  name: z
    .string()
    .trim()
    .min(2, "Fee structure name must be at least 2 characters.")
    .max(120, "Fee structure name must be at most 120 characters."),
  amount: z
    .number("Amount must be a number.")
    .finite("Amount must be a finite number.")
    .positive("Amount must be greater than zero.")
    .max(10000000, "Amount must be at most 10,000,000."),
  frequency: z.enum(FEE_FREQUENCIES, {
    error: "Select a valid fee frequency.",
  }),
  dueDate: isoDateSchema.nullable(),
  isActive: z.boolean(),
});

export type FeeStructureInput = z.infer<typeof feeStructureSchema>;

export const assignStudentFeesSchema = z.object({
  feeStructureId: z.uuid("Select a valid fee structure."),
  studentIds: z
    .array(z.uuid("Select valid students."))
    .min(1, "Select at least one student.")
    .max(500, "Select at most 500 students at once.")
    .refine(
      (studentIds) => new Set(studentIds).size === studentIds.length,
      "Select each student only once.",
    ),
  dueDate: isoDateSchema.nullable(),
  discount: z
    .number("Discount must be a number.")
    .finite("Discount must be a finite number.")
    .min(0, "Discount cannot be negative.")
    .max(10000000, "Discount must be at most 10,000,000."),
});

export type AssignStudentFeesInput = z.infer<typeof assignStudentFeesSchema>;

export const generateStudentFeesSchema = z.object({
  academicSessionId: z.uuid("Select a valid academic session."),
  classId: z.uuid("Select a valid class.").nullable(),
});

export type GenerateStudentFeesInput = z.infer<
  typeof generateStudentFeesSchema
>;

export const updateStudentFeeSchema = z.object({
  discount: z
    .number("Discount must be a number.")
    .finite("Discount must be a finite number.")
    .min(0, "Discount cannot be negative.")
    .max(10000000, "Discount must be at most 10,000,000."),
  dueDate: isoDateSchema.nullable(),
  status: z.enum(["pending", "waived"], {
    error: "Select a valid student fee status.",
  }),
});

export type UpdateStudentFeeInput = z.infer<typeof updateStudentFeeSchema>;
