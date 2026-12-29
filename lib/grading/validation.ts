import { z } from "zod";

export const gradingScaleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Grading scale name must be at least 2 characters.")
    .max(120, "Grading scale name must be at most 120 characters."),
  isActive: z.boolean(),
});

export type GradingScaleInput = z.infer<typeof gradingScaleSchema>;

export const gradeBandSchema = z
  .object({
    gradingScaleId: z.uuid("Select a valid grading scale."),
    grade: z
      .string()
      .trim()
      .min(1, "Grade label is required.")
      .max(20, "Grade label must be at most 20 characters."),
    minPercentage: z
      .number("Minimum percentage must be a number.")
      .min(0, "Minimum percentage cannot be negative.")
      .max(100, "Minimum percentage must be at most 100."),
    maxPercentage: z
      .number("Maximum percentage must be a number.")
      .min(0, "Maximum percentage cannot be negative.")
      .max(100, "Maximum percentage must be at most 100."),
    gradePoint: z
      .number("Grade point must be a number.")
      .min(0, "Grade point cannot be negative.")
      .max(100, "Grade point must be at most 100.")
      .nullable(),
  })
  .refine((data) => data.maxPercentage >= data.minPercentage, {
    path: ["maxPercentage"],
    message: "Maximum percentage cannot be less than minimum percentage.",
  });

export type GradeBandInput = z.infer<typeof gradeBandSchema>;
