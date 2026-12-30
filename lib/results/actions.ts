"use server";

import { and, asc, desc, eq, inArray } from "drizzle-orm";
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
  gradeBands,
  gradingScales,
  marks,
  sections,
  students,
  users,
} from "@/lib/db/schema";
import type { NewExamResult } from "@/lib/db/schema";
import {
  requireResultPublisher,
  RESULTS_GUEST_READ_ONLY_MESSAGE,
} from "@/lib/results/access";
import {
  computeStudentResult,
  type ResultGradeBandInput,
  type ResultMarkInput,
} from "@/lib/results/calculation";
import {
  canPublishResultSection,
  resolveResultsActorScope,
} from "@/lib/results/scope";
import { resultSelectionSchema } from "@/lib/results/validation";

function revalidateResultPaths() {
  revalidatePath("/academic/results");
  revalidatePath("/academic/marks");
  revalidatePath("/lists/result");
  revalidatePath("/student");
  revalidatePath("/parent");
}

export async function calculateResultsAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  return executeResultAction(false, formData);
}

export async function publishResultsAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  return executeResultAction(true, formData);
}

async function executeResultAction(
  publish: boolean,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireResultPublisher();

  if (!actor) {
    return formErrorState(RESULTS_GUEST_READ_ONLY_MESSAGE);
  }

  const parsed = resultSelectionSchema.safeParse({
    examId: getFormString(formData, "examId"),
    classId: getFormString(formData, "classId"),
    sectionId: getFormString(formData, "sectionId"),
  });

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const { examId, classId, sectionId } = parsed.data;
  const { schoolId } = actor;

  try {
    const result = await db.transaction(async (tx) => {
      const scope = await resolveResultsActorScope(tx, schoolId, actor);

      if (!canPublishResultSection(scope, { classId, sectionId })) {
        return formErrorState(
          "You can only calculate or publish results for your assigned class section.",
          {
            sectionId:
              "You are not assigned as the class teacher for the selected class section.",
          },
        );
      }

      const [exam] = await tx
        .select({
          id: exams.id,
          name: exams.name,
          status: exams.status,
        })
        .from(exams)
        .where(and(eq(exams.id, examId), eq(exams.schoolId, schoolId)))
        .limit(1);

      if (!exam) {
        return formErrorState("Select a valid examination.", {
          examId:
            "The selected examination no longer exists in the active school.",
        });
      }

      const [schoolClass] = await tx
        .select({
          id: classes.id,
          name: classes.name,
        })
        .from(classes)
        .where(and(eq(classes.id, classId), eq(classes.schoolId, schoolId)))
        .limit(1);

      if (!schoolClass) {
        return formErrorState("Select a valid class.", {
          classId:
            "The selected class no longer exists in the active school.",
        });
      }

      const [section] = await tx
        .select({
          id: sections.id,
          classId: sections.classId,
          name: sections.name,
        })
        .from(sections)
        .where(
          and(eq(sections.id, sectionId), eq(sections.schoolId, schoolId)),
        )
        .limit(1);

      if (!section) {
        return formErrorState("Select a valid class section.", {
          sectionId:
            "The selected section no longer exists in the active school.",
        });
      }

      if (section.classId !== classId) {
        return formErrorState("Select a valid class section.", {
          sectionId:
            "Select a section that belongs to the selected class.",
        });
      }

      const scheduleRows = await tx
        .select({
          id: examSchedules.id,
          maxMarks: examSchedules.maxMarks,
          passingMarks: examSchedules.passingMarks,
        })
        .from(examSchedules)
        .where(
          and(
            eq(examSchedules.schoolId, schoolId),
            eq(examSchedules.examId, exam.id),
            eq(examSchedules.classId, classId),
          ),
        )
        .orderBy(asc(examSchedules.examDate), asc(examSchedules.id));

      if (scheduleRows.length === 0) {
        return formErrorState(
          "No subjects are scheduled for this examination and class.",
          {
            examId:
              "Add exam schedules for this class before calculating results.",
          },
        );
      }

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
            eq(students.classId, classId),
            eq(students.sectionId, sectionId),
            eq(students.status, "active"),
          ),
        )
        .orderBy(asc(users.name));

      if (studentRows.length === 0) {
        return formErrorState(
          "There are no active students in the selected class section.",
          {
            sectionId:
              "Enroll active students in this class section before calculating results.",
          },
        );
      }

      const scheduleIds = scheduleRows.map((schedule) => schedule.id);
      const studentIds = studentRows.map((student) => student.id);

      const markRows = await tx
        .select({
          examScheduleId: marks.examScheduleId,
          studentId: marks.studentId,
          marksObtained: marks.marksObtained,
          isAbsent: marks.isAbsent,
        })
        .from(marks)
        .where(
          and(
            eq(marks.schoolId, schoolId),
            inArray(marks.examScheduleId, scheduleIds),
            inArray(marks.studentId, studentIds),
          ),
        );

      const existingResults = await tx
        .select({
          id: examResults.id,
          studentId: examResults.studentId,
          publicationStatus: examResults.publicationStatus,
        })
        .from(examResults)
        .where(
          and(
            eq(examResults.schoolId, schoolId),
            eq(examResults.examId, exam.id),
            inArray(examResults.studentId, studentIds),
          ),
        );

      if (
        existingResults.some(
          (row) => row.publicationStatus === "published",
        )
      ) {
        return formErrorState(
          publish
            ? "Results for this class section are already published."
            : "Published results for this class section are locked and cannot be recalculated.",
          {
            sectionId:
              "Published results are locked. Contact an administrator if a correction is required.",
          },
        );
      }

      const [activeScale] = await tx
        .select({
          id: gradingScales.id,
          name: gradingScales.name,
        })
        .from(gradingScales)
        .where(
          and(
            eq(gradingScales.schoolId, schoolId),
            eq(gradingScales.isActive, true),
          ),
        )
        .limit(1);

      let bands: ResultGradeBandInput[] = [];

      if (activeScale) {
        bands = await tx
          .select({
            grade: gradeBands.grade,
            minPercentage: gradeBands.minPercentage,
            maxPercentage: gradeBands.maxPercentage,
            gradePoint: gradeBands.gradePoint,
          })
          .from(gradeBands)
          .where(
            and(
              eq(gradeBands.schoolId, schoolId),
              eq(gradeBands.gradingScaleId, activeScale.id),
            ),
          )
          .orderBy(desc(gradeBands.minPercentage), asc(gradeBands.grade));
      }

      const marksByStudent = new Map<string, ResultMarkInput[]>();

      for (const mark of markRows) {
        const current = marksByStudent.get(mark.studentId) ?? [];
        current.push({
          examScheduleId: mark.examScheduleId,
          marksObtained: mark.marksObtained,
          isAbsent: mark.isAbsent,
        });
        marksByStudent.set(mark.studentId, current);
      }

      const existingByStudentId = new Map(
        existingResults.map((row) => [row.studentId, row]),
      );

      const now = new Date();
      const computedResults = studentRows.map((student) => ({
        student,
        computation: computeStudentResult({
          schedules: scheduleRows,
          marks: marksByStudent.get(student.id) ?? [],
          gradeBands: bands,
        }),
      }));

      const inserts: NewExamResult[] = [];

      for (const { student, computation } of computedResults) {
        const values = {
          totalMarks: computation.totalMarks,
          obtainedMarks: computation.obtainedMarks,
          percentage: computation.percentage,
          grade: computation.grade,
          gradePoint: computation.gradePoint,
          status: computation.status,
          publicationStatus: publish
            ? ("published" as const)
            : ("draft" as const),
          publishedAt: publish ? now : null,
          publishedById: publish ? actor.id : null,
          updatedAt: now,
        };
        const existing = existingByStudentId.get(student.id);

        if (existing) {
          await tx
            .update(examResults)
            .set(values)
            .where(
              and(
                eq(examResults.id, existing.id),
                eq(examResults.schoolId, schoolId),
              ),
            );
        } else {
          inserts.push({
            schoolId,
            examId: exam.id,
            studentId: student.id,
            ...values,
          });
        }
      }

      if (inserts.length > 0) {
        await tx.insert(examResults).values(inserts);
      }

      const statusCounts = computedResults.reduce(
        (counts, entry) => {
          counts[entry.computation.status] += 1;
          return counts;
        },
        { pass: 0, fail: 0, incomplete: 0 },
      );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: publish ? "results.published" : "results.calculated",
        entityType: "exam",
        entityId: exam.id,
        metadata: {
          examId: exam.id,
          examName: exam.name,
          classId,
          className: schoolClass.name,
          sectionId,
          sectionName: section.name,
          studentCount: studentRows.length,
          totalMarks: scheduleRows.reduce(
            (total, schedule) => total + schedule.maxMarks,
            0,
          ),
          statusCounts,
          gradingScale: activeScale?.name ?? null,
          publicationStatus: publish ? "published" : "draft",
          ...(publish ? { publishedAt: now.toISOString() } : {}),
        },
      });

      return formSuccessState(
        publish
          ? `Results published for ${studentRows.length} ${
              studentRows.length === 1 ? "student" : "students"
            }.`
          : `Draft results calculated for ${studentRows.length} ${
              studentRows.length === 1 ? "student" : "students"
            }.`,
      );
    });

    if (result.status === "success") {
      revalidateResultPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "Results changed while this request was being processed. Reload the page and try again.",
      );
    }

    console.error(
      publish ? "Failed to publish results:" : "Failed to calculate results:",
      error,
    );
    return formErrorState(
      publish
        ? "Unable to publish results. Please try again."
        : "Unable to calculate results. Please try again.",
    );
  }
}
