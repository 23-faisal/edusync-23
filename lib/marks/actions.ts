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
import { db } from "@/lib/db";
import {
  auditLogs,
  classes,
  examResults,
  examSchedules,
  exams,
  marks,
  sections,
  students,
  subjects,
  users,
} from "@/lib/db/schema";
import {
  MARKS_GUEST_READ_ONLY_MESSAGE,
  requireMarksEntryActor,
} from "@/lib/marks/access";
import { studentCountLabel } from "@/lib/marks/display";
import {
  canAccessMarksSchedule,
  getAllowedMarksSectionIds,
  resolveMarksActorScope,
} from "@/lib/marks/scope";
import { saveMarksSchema } from "@/lib/marks/validation";

function revalidateMarksPaths() {
  revalidatePath("/academic/marks");
  revalidatePath("/academic/results");
  revalidatePath("/lists/result");
}

function parseEntries(rawEntries: string): unknown[] | null {
  if (!rawEntries.trim()) {
    return [];
  }

  try {
    return JSON.parse(rawEntries) as unknown[];
  } catch {
    return null;
  }
}

function duplicateMarksError(): AcademicFormState {
  return formErrorState(
    "Marks have already been entered for one or more students. Reload the page and try again.",
    {
      entries:
        "One or more marks were entered by another user. Reload the marks sheet and submit again.",
    },
  );
}

export async function saveMarksAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireMarksEntryActor();

  if (!actor) {
    return formErrorState(MARKS_GUEST_READ_ONLY_MESSAGE);
  }

  const entries = parseEntries(getFormString(formData, "entries"));

  if (!entries) {
    return formErrorState(
      "Invalid marks data. Reload the page and try again.",
      {
        entries: "The marks entries could not be read.",
      },
    );
  }

  const parsed = saveMarksSchema.safeParse({
    examScheduleId: getFormString(formData, "examScheduleId"),
    sectionId: getFormString(formData, "sectionId"),
    entries,
  });

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const { schoolId } = actor;
  const { examScheduleId, sectionId } = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const scope = await resolveMarksActorScope(tx, schoolId, actor);

      const [schedule] = await tx
        .select({
          id: examSchedules.id,
          examId: examSchedules.examId,
          examName: exams.name,
          examStatus: exams.status,
          classId: examSchedules.classId,
          className: classes.name,
          subjectId: examSchedules.subjectId,
          subjectName: subjects.name,
          examDate: examSchedules.examDate,
          maxMarks: examSchedules.maxMarks,
          passingMarks: examSchedules.passingMarks,
        })
        .from(examSchedules)
        .innerJoin(
          exams,
          and(
            eq(examSchedules.examId, exams.id),
            eq(exams.schoolId, schoolId),
          ),
        )
        .innerJoin(
          classes,
          and(
            eq(examSchedules.classId, classes.id),
            eq(classes.schoolId, schoolId),
          ),
        )
        .innerJoin(
          subjects,
          and(
            eq(examSchedules.subjectId, subjects.id),
            eq(subjects.schoolId, schoolId),
          ),
        )
        .where(
          and(
            eq(examSchedules.id, examScheduleId),
            eq(examSchedules.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!schedule) {
        return formErrorState(
          "The selected exam schedule no longer exists in the active school.",
          {
            examScheduleId:
              "Select a valid exam schedule in the active school.",
          },
        );
      }

      if (schedule.examStatus === "published") {
        return formErrorState(
          "Marks cannot be changed after the examination results are published.",
        );
      }

      if (!canAccessMarksSchedule(scope, schedule)) {
        return formErrorState(
          "You can only enter marks for classes and subjects assigned to you.",
          {
            examScheduleId:
              "You are not assigned to this class and subject for the selected examination.",
          },
        );
      }

      const [section] = await tx
        .select({
          id: sections.id,
          classId: sections.classId,
          name: sections.name,
        })
        .from(sections)
        .where(
          and(
            eq(sections.id, sectionId),
            eq(sections.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!section) {
        return formErrorState("Select a valid class section.", {
          sectionId:
            "The selected section no longer exists in the active school.",
        });
      }

      if (section.classId !== schedule.classId) {
        return formErrorState("Select a valid class section.", {
          sectionId:
            "Select a section that belongs to the selected examination's class.",
        });
      }

      const allowedSectionIds = getAllowedMarksSectionIds(
        scope,
        schedule,
      );

      if (
        allowedSectionIds !== null &&
        !allowedSectionIds.includes(sectionId)
      ) {
        return formErrorState(
          "You can only enter marks for class sections assigned to you.",
          {
            sectionId:
              "You are not assigned to this class section for the selected examination.",
          },
        );
      }

      const [publishedResult] = await tx
        .select({ id: examResults.id })
        .from(examResults)
        .innerJoin(
          students,
          and(
            eq(examResults.studentId, students.id),
            eq(students.schoolId, schoolId),
            eq(students.classId, schedule.classId),
            eq(students.sectionId, sectionId),
          ),
        )
        .where(
          and(
            eq(examResults.schoolId, schoolId),
            eq(examResults.examId, schedule.examId),
            eq(examResults.publicationStatus, "published"),
          ),
        )
        .limit(1);

      if (publishedResult) {
        return formErrorState(
          "Results for this class section have been published, so marks are locked and cannot be changed.",
        );
      }

      const studentIds = parsed.data.entries.map(
        (entry) => entry.studentId,
      );

      const studentRows = await tx
        .select({
          id: students.id,
          name: users.name,
          admissionNumber: students.admissionNumber,
        })
        .from(students)
        .innerJoin(
          users,
          and(
            eq(students.userId, users.id),
            eq(users.schoolId, schoolId),
          ),
        )
        .where(
          and(
            eq(students.schoolId, schoolId),
            eq(students.classId, schedule.classId),
            eq(students.sectionId, sectionId),
            eq(students.status, "active"),
            inArray(students.id, studentIds),
          ),
        );

      if (studentRows.length !== parsed.data.entries.length) {
        return formErrorState(
          "Some selected students are not active in this class section.",
          {
            entries:
              "Only active students enrolled in the selected class section can receive marks.",
          },
        );
      }

      const studentById = new Map(
        studentRows.map((student) => [student.id, student]),
      );

      const existingRows = await tx
        .select({
          id: marks.id,
          studentId: marks.studentId,
          marksObtained: marks.marksObtained,
          isAbsent: marks.isAbsent,
          remarks: marks.remarks,
        })
        .from(marks)
        .where(
          and(
            eq(marks.schoolId, schoolId),
            eq(marks.examScheduleId, examScheduleId),
            inArray(marks.studentId, studentIds),
          ),
        );

      const existingByStudentId = new Map(
        existingRows.map((row) => [row.studentId, row]),
      );

      const normalizedEntries: Array<{
        studentId: string;
        marksObtained: number;
        isAbsent: boolean;
        remarks: string | null;
      }> = [];

      for (const entry of parsed.data.entries) {
        if (!entry.isAbsent && entry.marksObtained === null) {
          const existing = existingByStudentId.get(entry.studentId);

          if (existing) {
            const student = studentById.get(entry.studentId);
            const name = student?.name ?? "This student";

            return formErrorState(
              `${name} already has recorded marks. Enter marks or mark the student absent.`,
              {
                entries:
                  "Recorded marks cannot be cleared. Enter new marks, mark the student absent, or leave the recorded value unchanged.",
              },
            );
          }

          continue;
        }

        if (
          !entry.isAbsent &&
          (entry.marksObtained ?? 0) > schedule.maxMarks
        ) {
          return formErrorState(
            `Marks obtained cannot exceed the maximum marks (${schedule.maxMarks}) for this examination.`,
            {
              entries: `One or more marks exceed the maximum marks (${schedule.maxMarks}).`,
            },
          );
        }

        normalizedEntries.push({
          studentId: entry.studentId,
          marksObtained: entry.isAbsent ? 0 : (entry.marksObtained ?? 0),
          isAbsent: entry.isAbsent,
          remarks: entry.remarks,
        });
      }

      if (normalizedEntries.length === 0) {
        return formErrorState(
          "Enter marks for at least one student or mark a student absent.",
          {
            entries: "No marks were entered.",
          },
        );
      }

      const newEntries: typeof normalizedEntries = [];
      const updatedEntries: Array<{
        existing: (typeof existingRows)[number];
        entry: (typeof normalizedEntries)[number];
      }> = [];

      for (const entry of normalizedEntries) {
        const existing = existingByStudentId.get(entry.studentId);

        if (!existing) {
          newEntries.push(entry);
          continue;
        }

        if (
          existing.marksObtained === entry.marksObtained &&
          existing.isAbsent === entry.isAbsent &&
          (existing.remarks ?? null) === entry.remarks
        ) {
          continue;
        }

        updatedEntries.push({ existing, entry });
      }

      if (newEntries.length === 0 && updatedEntries.length === 0) {
        return formSuccessState("Marks are already up to date.");
      }

      for (const { existing, entry } of updatedEntries) {
        await tx
          .update(marks)
          .set({
            marksObtained: entry.marksObtained,
            isAbsent: entry.isAbsent,
            remarks: entry.remarks,
            enteredById: actor.id,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(marks.id, existing.id),
              eq(marks.schoolId, schoolId),
            ),
          );
      }

      const insertedMarkIds = new Map<string, string>();

      if (newEntries.length > 0) {
        const insertedRows = await tx
          .insert(marks)
          .values(
            newEntries.map((entry) => ({
              schoolId,
              examScheduleId,
              studentId: entry.studentId,
              marksObtained: entry.marksObtained,
              isAbsent: entry.isAbsent,
              remarks: entry.remarks,
              enteredById: actor.id,
            })),
          )
          .returning({
            id: marks.id,
            studentId: marks.studentId,
          });

        for (const row of insertedRows) {
          insertedMarkIds.set(row.studentId, row.id);
        }
      }

      const auditMetadataBase = {
        examScheduleId,
        examId: schedule.examId,
        examName: schedule.examName,
        classId: schedule.classId,
        className: schedule.className,
        subjectId: schedule.subjectId,
        subjectName: schedule.subjectName,
        sectionId,
        sectionName: section.name,
        maxMarks: schedule.maxMarks,
      };

      const auditRows = [
        ...newEntries.map((entry) => {
          const student = studentById.get(entry.studentId);

          return {
            schoolId,
            actorId: actor.id,
            action: "marks.entered",
            entityType: "mark",
            entityId: insertedMarkIds.get(entry.studentId) ?? entry.studentId,
            metadata: {
              ...auditMetadataBase,
              studentId: entry.studentId,
              studentName: student?.name ?? null,
              admissionNumber: student?.admissionNumber ?? null,
              marksObtained: entry.marksObtained,
              isAbsent: entry.isAbsent,
              remarks: entry.remarks,
            },
          };
        }),
        ...updatedEntries.map(({ existing, entry }) => {
          const student = studentById.get(entry.studentId);

          return {
            schoolId,
            actorId: actor.id,
            action: "marks.updated",
            entityType: "mark",
            entityId: existing.id,
            metadata: {
              ...auditMetadataBase,
              studentId: entry.studentId,
              studentName: student?.name ?? null,
              admissionNumber: student?.admissionNumber ?? null,
              previous: {
                marksObtained: existing.marksObtained,
                isAbsent: existing.isAbsent,
                remarks: existing.remarks,
              },
              current: {
                marksObtained: entry.marksObtained,
                isAbsent: entry.isAbsent,
                remarks: entry.remarks,
              },
            },
          };
        }),
      ];

      if (auditRows.length > 0) {
        await tx.insert(auditLogs).values(auditRows);
      }

      if (newEntries.length > 0 && updatedEntries.length > 0) {
        return formSuccessState(
          `Marks saved: ${studentCountLabel(newEntries.length)} entered and ${studentCountLabel(updatedEntries.length)} updated.`,
        );
      }

      if (updatedEntries.length > 0) {
        return formSuccessState(
          `Marks updated for ${studentCountLabel(updatedEntries.length)}.`,
        );
      }

      return formSuccessState(
        `Marks entered for ${studentCountLabel(newEntries.length)}.`,
      );
    });

    if (result.status === "success") {
      revalidateMarksPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return duplicateMarksError();
    }

    console.error("Failed to save marks:", error);
    return formErrorState("Unable to save marks. Please try again.");
  }
}
