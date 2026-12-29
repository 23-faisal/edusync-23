import { z } from "zod";

import { isoDateSchema } from "@/lib/academic/validation";

export const ATTENDANCE_STATUSES = [
  "present",
  "absent",
  "late",
  "excused",
] as const;

export type AttendanceStatusValue = (typeof ATTENDANCE_STATUSES)[number];

export const attendanceStatusSchema = z.enum(ATTENDANCE_STATUSES, {
  error: "Select a valid attendance status.",
});

export const ATTENDANCE_REMARKS_MAX_LENGTH = 300;
export const ATTENDANCE_MAX_ENTRIES = 500;

export const attendanceRemarksSchema = z
  .string()
  .trim()
  .max(
    ATTENDANCE_REMARKS_MAX_LENGTH,
    `Remarks must be at most ${ATTENDANCE_REMARKS_MAX_LENGTH} characters.`,
  )
  .nullable()
  .optional()
  .transform((value) => (value ? value : null));

export const attendanceEntrySchema = z.object({
  studentId: z.uuid("Select a valid student."),
  status: attendanceStatusSchema,
  remarks: attendanceRemarksSchema,
});

export const markStudentAttendanceSchema = z
  .object({
    classId: z.uuid("Select a valid class."),
    sectionId: z.uuid("Select a valid section."),
    date: isoDateSchema,
    entries: z
      .array(attendanceEntrySchema)
      .min(1, "Select at least one student to mark attendance for.")
      .max(
        ATTENDANCE_MAX_ENTRIES,
        `Attendance can be marked for at most ${ATTENDANCE_MAX_ENTRIES} students at a time.`,
      ),
  })
  .superRefine((data, ctx) => {
    const seen = new Set<string>();

    data.entries.forEach((entry, index) => {
      if (seen.has(entry.studentId)) {
        ctx.addIssue({
          code: "custom",
          path: ["entries", index, "studentId"],
          message: "Each student can only be marked once per day.",
        });
      }

      seen.add(entry.studentId);
    });
  });

export const markOwnStaffAttendanceSchema = z.object({
  date: isoDateSchema,
  status: attendanceStatusSchema,
  remarks: attendanceRemarksSchema,
});

export const markStaffAttendanceSchema = z.object({
  userId: z.uuid("Select a valid staff member."),
  date: isoDateSchema,
  status: attendanceStatusSchema,
  remarks: attendanceRemarksSchema,
});

export type MarkStudentAttendanceInput = z.infer<
  typeof markStudentAttendanceSchema
>;
export type AttendanceEntryInput = z.infer<typeof attendanceEntrySchema>;
export type MarkOwnStaffAttendanceInput = z.infer<
  typeof markOwnStaffAttendanceSchema
>;
export type MarkStaffAttendanceInput = z.infer<
  typeof markStaffAttendanceSchema
>;
