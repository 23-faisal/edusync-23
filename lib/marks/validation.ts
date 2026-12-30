import { z } from "zod";

export const MARKS_REMARKS_MAX_LENGTH = 300;
export const MARKS_MAX_ENTRIES = 500;
export const MARKS_MAX_VALUE = 10000;

export const markEntrySchema = z.object({
  studentId: z.uuid("Select a valid student."),
  isAbsent: z.boolean(),
  marksObtained: z
    .number("Marks obtained must be a number.")
    .finite("Marks obtained must be a valid number.")
    .min(0, "Marks obtained cannot be negative.")
    .max(
      MARKS_MAX_VALUE,
      `Marks obtained must be at most ${MARKS_MAX_VALUE}.`,
    )
    .nullable(),
  remarks: z
    .string()
    .trim()
    .max(
      MARKS_REMARKS_MAX_LENGTH,
      `Remarks must be at most ${MARKS_REMARKS_MAX_LENGTH} characters.`,
    )
    .nullable()
    .optional()
    .transform((value) => (value ? value : null)),
});

export type MarkEntryInput = z.infer<typeof markEntrySchema>;

export const saveMarksSchema = z
  .object({
    examScheduleId: z.uuid("Select a valid exam schedule."),
    sectionId: z.uuid("Select a valid section."),
    entries: z
      .array(markEntrySchema)
      .min(1, "Provide at least one student marks entry.")
      .max(
        MARKS_MAX_ENTRIES,
        `Marks can be entered for at most ${MARKS_MAX_ENTRIES} students at a time.`,
      ),
  })
  .superRefine((data, context) => {
    const seen = new Set<string>();

    data.entries.forEach((entry, index) => {
      if (seen.has(entry.studentId)) {
        context.addIssue({
          code: "custom",
          path: ["entries", index, "studentId"],
          message: "Each student can only appear once in a marks submission.",
        });
      }

      seen.add(entry.studentId);
    });
  });

export type SaveMarksInput = z.infer<typeof saveMarksSchema>;
