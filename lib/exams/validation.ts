import { z } from "zod";

import { isoDateSchema, isoTimeSchema } from "@/lib/academic/validation";

export const EXAM_MANAGEMENT_STATUSES = [
  "draft",
  "scheduled",
  "ongoing",
  "completed",
] as const;

export type ExamManagementStatus =
  (typeof EXAM_MANAGEMENT_STATUSES)[number];

export const examSchema = z
  .object({
    academicSessionId: z.uuid("Select a valid academic session."),
    name: z
      .string()
      .trim()
      .min(3, "Examination name must be at least 3 characters.")
      .max(120, "Examination name must be at most 120 characters."),
    description: z
      .string()
      .trim()
      .max(1000, "Description must be at most 1000 characters.")
      .nullable(),
    startDate: isoDateSchema.nullable(),
    endDate: isoDateSchema.nullable(),
    status: z.enum(EXAM_MANAGEMENT_STATUSES, {
      error: "Select a valid examination status.",
    }),
  })
  .superRefine((data, context) => {
    if (
      data.startDate &&
      data.endDate &&
      data.endDate < data.startDate
    ) {
      context.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "End date cannot be before the start date.",
      });
    }
  });

export type ExamInput = z.infer<typeof examSchema>;

export const examScheduleSchema = z
  .object({
    examId: z.uuid("Select a valid examination."),
    classId: z.uuid("Select a valid class."),
    subjectId: z.uuid("Select a valid subject."),
    examDate: isoDateSchema,
    startTime: isoTimeSchema.nullable(),
    durationMinutes: z
      .number("Duration must be a number.")
      .int("Duration must be a whole number.")
      .min(1, "Duration must be at least 1 minute.")
      .max(1440, "Duration must be at most 1440 minutes.")
      .nullable(),
    room: z
      .string()
      .trim()
      .max(60, "Room must be at most 60 characters.")
      .nullable(),
    maxMarks: z
      .number("Maximum marks must be a number.")
      .int("Maximum marks must be a whole number.")
      .min(1, "Maximum marks must be at least 1.")
      .max(10000, "Maximum marks must be at most 10000."),
    passingMarks: z
      .number("Passing marks must be a number.")
      .int("Passing marks must be a whole number.")
      .min(0, "Passing marks cannot be negative.")
      .max(10000, "Passing marks must be at most 10000."),
  })
  .refine((data) => data.passingMarks <= data.maxMarks, {
    path: ["passingMarks"],
    message: "Passing marks cannot exceed maximum marks.",
  });

export type ExamScheduleInput = z.infer<typeof examScheduleSchema>;
