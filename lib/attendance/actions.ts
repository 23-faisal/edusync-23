"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import {
  formErrorState,
  formSuccessState,
  getFormString,
  isUniqueViolation,
  validationErrorState,
} from "@/lib/academic/action-utils";
import type { AcademicFormState } from "@/lib/academic/action-state";
import { evaluateStudentAbsenceAlertsInTransaction } from "@/lib/attendance/absence-alerts";
import {
  ATTENDANCE_GUEST_READ_ONLY_MESSAGE,
  canCorrectStudentAttendance,
  requireStudentAttendanceMarker,
} from "@/lib/attendance/access";
import {
  markStudentAttendanceSchema,
  type AttendanceEntryInput,
} from "@/lib/attendance/validation";
import { db } from "@/lib/db";
import {
  auditLogs,
  classAssignments,
  classes,
  sections,
  studentAttendance,
  students,
  teachers,
  users,
} from "@/lib/db/schema";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

function revalidateAttendancePaths() {
  revalidatePath("/attendances");
  revalidatePath("/lists/attendances");
  revalidatePath("/teacher");
  revalidatePath("/student");
  revalidatePath("/parent");
}

function parseAttendanceEntries(rawEntries: string): unknown[] | null {
  if (!rawEntries.trim()) {
    return [];
  }

  try {
    return JSON.parse(rawEntries) as unknown[];
  } catch {
    return null;
  }
}

async function validateClassAndSection(
  tx: Transaction,
  schoolId: string,
  classId: string,
  sectionId: string,
): Promise<AcademicFormState | null> {
  const [schoolClass] = await tx
    .select({ id: classes.id })
    .from(classes)
    .where(and(eq(classes.id, classId), eq(classes.schoolId, schoolId)))
    .limit(1);

  if (!schoolClass) {
    return formErrorState("Select a valid class and section.", {
      classId: "The selected class no longer exists in the active school.",
    });
  }

  const [section] = await tx
    .select({ id: sections.id, classId: sections.classId })
    .from(sections)
    .where(
      and(eq(sections.id, sectionId), eq(sections.schoolId, schoolId)),
    )
    .limit(1);

  if (!section) {
    return formErrorState("Select a valid class and section.", {
      sectionId: "The selected section no longer exists in the active school.",
    });
  }

  if (section.classId !== classId) {
    return formErrorState("Select a valid class and section.", {
      sectionId: "Select a section that belongs to the selected class.",
    });
  }

  return null;
}

function studentCountLabel(count: number): string {
  return `${count} ${count === 1 ? "student" : "students"}`;
}

export async function markStudentAttendanceAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireStudentAttendanceMarker();

  if (!actor) {
    return formErrorState(ATTENDANCE_GUEST_READ_ONLY_MESSAGE);
  }

  const entries = parseAttendanceEntries(getFormString(formData, "entries"));

  if (!entries) {
    return formErrorState("Invalid attendance data. Reload the page and try again.", {
      entries: "The attendance entries could not be read.",
    });
  }

  const parsed = markStudentAttendanceSchema.safeParse({
    classId: getFormString(formData, "classId"),
    sectionId: getFormString(formData, "sectionId"),
    date: getFormString(formData, "date"),
    entries,
  });

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const { schoolId } = actor;
  const { classId, sectionId, date } = parsed.data;
  const canCorrect = canCorrectStudentAttendance(actor);

  try {
    const result = await db.transaction(async (tx) => {
      const classSectionError = await validateClassAndSection(
        tx,
        schoolId,
        classId,
        sectionId,
      );

      if (classSectionError) {
        return classSectionError;
      }

      if (actor.role === "class_teacher") {
        const [assignment] = await tx
          .select({ id: classAssignments.id })
          .from(classAssignments)
          .innerJoin(
            teachers,
            and(
              eq(classAssignments.teacherId, teachers.id),
              eq(teachers.schoolId, schoolId),
            ),
          )
          .where(
            and(
              eq(classAssignments.schoolId, schoolId),
              eq(classAssignments.classId, classId),
              eq(classAssignments.sectionId, sectionId),
              eq(teachers.userId, actor.id),
            ),
          )
          .limit(1);

        if (!assignment) {
          return formErrorState(
            "You can only mark attendance for classes and sections assigned to you.",
            {
              sectionId:
                "Select a class and section where you are the assigned class teacher.",
            },
          );
        }
      }

      const studentIds = parsed.data.entries.map((entry) => entry.studentId);

      const studentRows = await tx
        .select({
          id: students.id,
          name: users.name,
          admissionNumber: students.admissionNumber,
        })
        .from(students)
        .innerJoin(
          users,
          and(eq(students.userId, users.id), eq(users.schoolId, schoolId)),
        )
        .where(
          and(
            eq(students.schoolId, schoolId),
            eq(students.classId, classId),
            eq(students.sectionId, sectionId),
            eq(students.status, "active"),
            inArray(students.id, studentIds),
          ),
        );

      if (studentRows.length !== parsed.data.entries.length) {
        return formErrorState(
          "Some selected students are not active in this class and section.",
          {
            entries:
              "Only active students assigned to the selected class and section can be marked.",
          },
        );
      }

      const studentById = new Map(
        studentRows.map((student) => [student.id, student]),
      );

      const existingRows = await tx
        .select({
          id: studentAttendance.id,
          studentId: studentAttendance.studentId,
          status: studentAttendance.status,
          remarks: studentAttendance.remarks,
        })
        .from(studentAttendance)
        .where(
          and(
            eq(studentAttendance.schoolId, schoolId),
            eq(studentAttendance.date, date),
            inArray(studentAttendance.studentId, studentIds),
          ),
        );

      if (existingRows.length > 0 && !canCorrect) {
        return formErrorState(
          "Attendance has already been recorded for this class and date. Only an administrator can correct existing attendance.",
          {
            date: "Attendance already exists for one or more students on this date.",
          },
        );
      }

      const existingByStudentId = new Map(
        existingRows.map((row) => [row.studentId, row]),
      );

      const newEntries: AttendanceEntryInput[] = [];
      const updatedEntries: Array<{
        existing: (typeof existingRows)[number];
        entry: AttendanceEntryInput;
      }> = [];

      for (const entry of parsed.data.entries) {
        const existing = existingByStudentId.get(entry.studentId);

        if (!existing) {
          newEntries.push(entry);
          continue;
        }

        if (
          existing.status === entry.status &&
          (existing.remarks ?? null) === entry.remarks
        ) {
          continue;
        }

        updatedEntries.push({ existing, entry });
      }

      if (newEntries.length === 0 && updatedEntries.length === 0) {
        return formSuccessState("Attendance is already up to date.");
      }

      for (const { existing, entry } of updatedEntries) {
        await tx
          .update(studentAttendance)
          .set({
            status: entry.status,
            remarks: entry.remarks,
            classId,
            sectionId,
            recordedById: actor.id,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(studentAttendance.id, existing.id),
              eq(studentAttendance.schoolId, schoolId),
            ),
          );
      }

      if (newEntries.length > 0) {
        await tx.insert(studentAttendance).values(
          newEntries.map((entry) => ({
            schoolId,
            studentId: entry.studentId,
            classId,
            sectionId,
            date,
            status: entry.status,
            remarks: entry.remarks,
            recordedById: actor.id,
          })),
        );
      }

      const auditRows = [
        ...newEntries.map((entry) => {
          const student = studentById.get(entry.studentId);

          return {
            schoolId,
            actorId: actor.id,
            action: "attendance.marked",
            entityType: "student_attendance",
            entityId: entry.studentId,
            metadata: {
              studentId: entry.studentId,
              studentName: student?.name ?? null,
              admissionNumber: student?.admissionNumber ?? null,
              classId,
              sectionId,
              date,
              status: entry.status,
              remarks: entry.remarks,
            },
          };
        }),
        ...updatedEntries.map(({ existing, entry }) => {
          const student = studentById.get(entry.studentId);

          return {
            schoolId,
            actorId: actor.id,
            action: "attendance.corrected",
            entityType: "student_attendance",
            entityId: entry.studentId,
            metadata: {
              studentId: entry.studentId,
              studentName: student?.name ?? null,
              admissionNumber: student?.admissionNumber ?? null,
              classId,
              sectionId,
              date,
              previousStatus: existing.status,
              previousRemarks: existing.remarks,
              status: entry.status,
              remarks: entry.remarks,
            },
          };
        }),
      ];

      if (auditRows.length > 0) {
        await tx.insert(auditLogs).values(auditRows);
      }

      for (const entry of parsed.data.entries) {
        if (entry.status !== "absent") {
          continue;
        }

        await evaluateStudentAbsenceAlertsInTransaction(tx, {
          schoolId,
          studentId: entry.studentId,
          date,
          actorId: actor.id,
        });
      }

      if (updatedEntries.length > 0 && newEntries.length > 0) {
        return formSuccessState(
          `Attendance saved: ${studentCountLabel(newEntries.length)} marked and ${studentCountLabel(updatedEntries.length)} corrected.`,
        );
      }

      if (updatedEntries.length > 0) {
        return formSuccessState(
          `Attendance corrected for ${studentCountLabel(updatedEntries.length)}.`,
        );
      }

      return formSuccessState(
        `Attendance marked for ${studentCountLabel(newEntries.length)}.`,
      );
    });

    if (result.status === "success") {
      revalidateAttendancePaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "Attendance has already been recorded for one or more students on this date.",
        {
          date: "Attendance already exists for this date.",
        },
      );
    }

    console.error("Failed to mark student attendance:", error);
    return formErrorState(
      "Unable to save attendance. Please try again.",
    );
  }
}
