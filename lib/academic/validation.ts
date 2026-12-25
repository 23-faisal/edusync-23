import { z } from "zod";

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export const isoDateSchema = z
  .string()
  .trim()
  .refine(isValidIsoDate, "Enter a valid date in YYYY-MM-DD format.");

export const isoTimeSchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid time in HH:MM format.");

export const academicSessionSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3, "Session name must be at least 3 characters.")
      .max(50, "Session name must be at most 50 characters."),
    startDate: isoDateSchema,
    endDate: isoDateSchema,
  })
  .refine((data) => data.endDate > data.startDate, {
    path: ["endDate"],
    message: "End date must be after the start date.",
  });

export type AcademicSessionInput = z.infer<typeof academicSessionSchema>;

export const classSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Class name is required.")
    .max(80, "Class name must be at most 80 characters."),
  academicSessionId: z.uuid("Select a valid academic session."),
  isActive: z.boolean(),
});

export type ClassInput = z.infer<typeof classSchema>;

export const sectionSchema = z.object({
  classId: z.uuid("Select a valid class."),
  name: z
    .string()
    .trim()
    .min(1, "Section name is required.")
    .max(20, "Section name must be at most 20 characters."),
  capacity: z
    .number("Capacity must be a number.")
    .int("Capacity must be a whole number.")
    .min(1, "Capacity must be at least 1.")
    .max(1000, "Capacity must be at most 1000.")
    .nullable(),
});

export type SectionInput = z.infer<typeof sectionSchema>;

export const subjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Subject name must be at least 2 characters.")
    .max(80, "Subject name must be at most 80 characters."),
  code: z
    .string()
    .trim()
    .regex(
      /^[A-Z0-9][A-Z0-9-]{1,11}$/,
      "Code must be 2–12 uppercase letters, numbers, or hyphens.",
    ),
  description: z
    .string()
    .trim()
    .max(500, "Description must be at most 500 characters.")
    .nullable(),
  isActive: z.boolean(),
});

export type SubjectInput = z.infer<typeof subjectSchema>;

export const classAssignmentSchema = z.object({
  teacherId: z.uuid("Select a valid teacher."),
  classId: z.uuid("Select a valid class."),
  sectionId: z.uuid("Select a valid section."),
});

export type ClassAssignmentInput = z.infer<typeof classAssignmentSchema>;

export const teacherAssignmentSchema = classAssignmentSchema.extend({
  subjectId: z.uuid("Select a valid subject."),
});

export type TeacherAssignmentInput = z.infer<typeof teacherAssignmentSchema>;

export const weekDayValues = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

export const routineEntrySchema = z
  .object({
    classId: z.uuid("Select a valid class."),
    sectionId: z.uuid("Select a valid section."),
    subjectId: z.uuid("Select a valid subject."),
    teacherId: z.uuid("Select a valid teacher.").nullable(),
    dayOfWeek: z.enum(weekDayValues, {
      error: "Select a valid day of the week.",
    }),
    startTime: isoTimeSchema,
    endTime: isoTimeSchema,
    room: z
      .string()
      .trim()
      .max(60, "Room must be at most 60 characters.")
      .nullable(),
  })
  .refine((data) => data.endTime > data.startTime, {
    path: ["endTime"],
    message: "End time must be after the start time.",
  });

export type RoutineEntryInput = z.infer<typeof routineEntrySchema>;
