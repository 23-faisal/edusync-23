"use server";

import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  actionError,
  actionSuccess,
  formErrorState,
  formSuccessState,
  getFormString,
  getOptionalFormString,
  isUniqueViolation,
  validationErrorState,
} from "@/lib/academic/action-utils";
import type {
  AcademicActionResult,
  AcademicFormState,
} from "@/lib/academic/action-state";
import { db } from "@/lib/db";
import {
  academicSessions,
  auditLogs,
  classes,
  examSchedules,
  exams,
  subjects,
} from "@/lib/db/schema";
import {
  EXAM_GUEST_READ_ONLY_MESSAGE,
  requireExamManager,
} from "@/lib/exams/access";
import {
  examScheduleSchema,
  examSchema,
} from "@/lib/exams/validation";

const examIdSchema = z.uuid("Invalid examination.");
const examScheduleIdSchema = z.uuid("Invalid exam schedule.");

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

function revalidateExamPaths() {
  revalidatePath("/lists/exams");
  revalidatePath("/academic/marks");
  revalidatePath("/academic/results");
  revalidatePath("/lists/result");
}

function parseOptionalNumber(value: string): number | null {
  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  return Number(trimmed);
}

function parseRequiredNumber(value: string): number {
  const trimmed = value.trim();

  if (!trimmed) {
    return Number.NaN;
  }

  return Number(trimmed);
}

function parseExamForm(formData: FormData) {
  return examSchema.safeParse({
    academicSessionId: getFormString(formData, "academicSessionId"),
    name: getFormString(formData, "name"),
    description: getOptionalFormString(formData, "description"),
    startDate: getOptionalFormString(formData, "startDate"),
    endDate: getOptionalFormString(formData, "endDate"),
    status: getFormString(formData, "status"),
  });
}

function parseExamScheduleForm(formData: FormData) {
  return examScheduleSchema.safeParse({
    examId: getFormString(formData, "examId"),
    classId: getFormString(formData, "classId"),
    subjectId: getFormString(formData, "subjectId"),
    examDate: getFormString(formData, "examDate"),
    startTime: getOptionalFormString(formData, "startTime"),
    durationMinutes: parseOptionalNumber(
      getFormString(formData, "durationMinutes"),
    ),
    room: getOptionalFormString(formData, "room"),
    maxMarks: parseRequiredNumber(getFormString(formData, "maxMarks")),
    passingMarks: parseRequiredNumber(
      getFormString(formData, "passingMarks"),
    ),
  });
}

function duplicateExamError(): AcademicFormState {
  return formErrorState(
    "An examination with this name already exists in the selected academic session.",
    {
      name: "This examination name is already used in the selected academic session.",
    },
  );
}

function duplicateScheduleError(): AcademicFormState {
  return formErrorState(
    "A schedule already exists for this examination, class, and subject.",
    {
      subjectId:
        "This class already has this subject scheduled for the examination.",
    },
  );
}

async function validateAcademicSession(
  tx: Transaction,
  schoolId: string,
  academicSessionId: string,
): Promise<AcademicFormState | null> {
  const [session] = await tx
    .select({ id: academicSessions.id })
    .from(academicSessions)
    .where(
      and(
        eq(academicSessions.id, academicSessionId),
        eq(academicSessions.schoolId, schoolId),
      ),
    )
    .limit(1);

  if (!session) {
    return formErrorState("Select a valid academic session.", {
      academicSessionId:
        "The selected academic session no longer exists in the active school.",
    });
  }

  return null;
}

async function validateScheduleReferences(
  tx: Transaction,
  schoolId: string,
  input: {
    examId: string;
    classId: string;
    subjectId: string;
  },
): Promise<
  | {
      error: AcademicFormState;
    }
  | {
      exam: {
        id: string;
        name: string;
        academicSessionId: string;
        status: string;
      };
      schoolClass: {
        id: string;
        name: string;
        academicSessionId: string;
      };
      subject: {
        id: string;
        name: string;
        code: string;
      };
    }
> {
  const [exam] = await tx
    .select({
      id: exams.id,
      name: exams.name,
      academicSessionId: exams.academicSessionId,
      status: exams.status,
    })
    .from(exams)
    .where(and(eq(exams.id, input.examId), eq(exams.schoolId, schoolId)))
    .limit(1);

  if (!exam) {
    return {
      error: formErrorState("Select a valid examination.", {
        examId: "The selected examination no longer exists in the active school.",
      }),
    };
  }

  if (exam.status === "published") {
    return {
      error: formErrorState(
        "Published examinations cannot be modified.",
      ),
    };
  }

  const [schoolClass] = await tx
    .select({
      id: classes.id,
      name: classes.name,
      academicSessionId: classes.academicSessionId,
    })
    .from(classes)
    .where(
      and(eq(classes.id, input.classId), eq(classes.schoolId, schoolId)),
    )
    .limit(1);

  if (!schoolClass) {
    return {
      error: formErrorState("Select a valid class.", {
        classId: "The selected class no longer exists in the active school.",
      }),
    };
  }

  if (schoolClass.academicSessionId !== exam.academicSessionId) {
    return {
      error: formErrorState("Select a valid class.", {
        classId:
          "Select a class that belongs to the examination's academic session.",
      }),
    };
  }

  const [subject] = await tx
    .select({
      id: subjects.id,
      name: subjects.name,
      code: subjects.code,
    })
    .from(subjects)
    .where(
      and(eq(subjects.id, input.subjectId), eq(subjects.schoolId, schoolId)),
    )
    .limit(1);

  if (!subject) {
    return {
      error: formErrorState("Select a valid subject.", {
        subjectId:
          "The selected subject no longer exists in the active school.",
      }),
    };
  }

  return { exam, schoolClass, subject };
}

export async function createExamAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireExamManager();

  if (!actor) {
    return formErrorState(EXAM_GUEST_READ_ONLY_MESSAGE);
  }

  const parsed = parseExamForm(formData);

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const { schoolId } = actor;
  const input = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const sessionError = await validateAcademicSession(
        tx,
        schoolId,
        input.academicSessionId,
      );

      if (sessionError) {
        return sessionError;
      }

      const [conflict] = await tx
        .select({ id: exams.id })
        .from(exams)
        .where(
          and(
            eq(exams.schoolId, schoolId),
            eq(exams.academicSessionId, input.academicSessionId),
            eq(exams.name, input.name),
          ),
        )
        .limit(1);

      if (conflict) {
        return duplicateExamError();
      }

      const [created] = await tx
        .insert(exams)
        .values({
          schoolId,
          academicSessionId: input.academicSessionId,
          name: input.name,
          description: input.description,
          startDate: input.startDate,
          endDate: input.endDate,
          status: input.status,
        })
        .returning();

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "exam.created",
        entityType: "exam",
        entityId: created.id,
        metadata: {
          name: created.name,
          academicSessionId: created.academicSessionId,
          status: created.status,
          startDate: created.startDate,
          endDate: created.endDate,
        },
      });

      return formSuccessState("Examination created.");
    });

    if (result.status === "success") {
      revalidateExamPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return duplicateExamError();
    }

    console.error("Failed to create examination:", error);
    return formErrorState(
      "Unable to create the examination. Please try again.",
    );
  }
}

export async function updateExamAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireExamManager();

  if (!actor) {
    return formErrorState(EXAM_GUEST_READ_ONLY_MESSAGE);
  }

  const parsedId = examIdSchema.safeParse(getFormString(formData, "id"));

  if (!parsedId.success) {
    return formErrorState("The selected examination is invalid.");
  }

  const parsed = parseExamForm(formData);

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const { schoolId } = actor;
  const input = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(exams)
        .where(
          and(
            eq(exams.id, parsedId.data),
            eq(exams.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return formErrorState("The examination no longer exists.");
      }

      if (existing.status === "published") {
        return formErrorState("Published examinations cannot be edited.");
      }

      const sessionError = await validateAcademicSession(
        tx,
        schoolId,
        input.academicSessionId,
      );

      if (sessionError) {
        return sessionError;
      }

      if (input.academicSessionId !== existing.academicSessionId) {
        const [schedule] = await tx
          .select({ id: examSchedules.id })
          .from(examSchedules)
          .where(
            and(
              eq(examSchedules.schoolId, schoolId),
              eq(examSchedules.examId, existing.id),
            ),
          )
          .limit(1);

        if (schedule) {
          return formErrorState(
            "The academic session cannot be changed after schedules have been added.",
            {
              academicSessionId:
                "Remove the examination's schedules before changing its academic session.",
            },
          );
        }
      }

      const [conflict] = await tx
        .select({ id: exams.id })
        .from(exams)
        .where(
          and(
            eq(exams.schoolId, schoolId),
            eq(exams.academicSessionId, input.academicSessionId),
            eq(exams.name, input.name),
            ne(exams.id, parsedId.data),
          ),
        )
        .limit(1);

      if (conflict) {
        return duplicateExamError();
      }

      await tx
        .update(exams)
        .set({
          academicSessionId: input.academicSessionId,
          name: input.name,
          description: input.description,
          startDate: input.startDate,
          endDate: input.endDate,
          status: input.status,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(exams.id, parsedId.data),
            eq(exams.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "exam.updated",
        entityType: "exam",
        entityId: parsedId.data,
        metadata: {
          previous: {
            academicSessionId: existing.academicSessionId,
            name: existing.name,
            description: existing.description,
            startDate: existing.startDate,
            endDate: existing.endDate,
            status: existing.status,
          },
          current: {
            academicSessionId: input.academicSessionId,
            name: input.name,
            description: input.description,
            startDate: input.startDate,
            endDate: input.endDate,
            status: input.status,
          },
        },
      });

      return formSuccessState("Examination updated.");
    });

    if (result.status === "success") {
      revalidateExamPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return duplicateExamError();
    }

    console.error("Failed to update examination:", error);
    return formErrorState(
      "Unable to update the examination. Please try again.",
    );
  }
}

export async function deleteExamAction(
  id: string,
): Promise<AcademicActionResult> {
  const actor = await requireExamManager();

  if (!actor) {
    return actionError(EXAM_GUEST_READ_ONLY_MESSAGE);
  }

  const parsedId = examIdSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid examination.");
  }

  const { schoolId } = actor;

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(exams)
        .where(
          and(
            eq(exams.id, parsedId.data),
            eq(exams.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return actionError("The examination no longer exists.");
      }

      if (existing.status === "published") {
        return actionError("Published examinations cannot be deleted.");
      }

      await tx
        .delete(exams)
        .where(
          and(
            eq(exams.id, existing.id),
            eq(exams.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "exam.deleted",
        entityType: "exam",
        entityId: existing.id,
        metadata: {
          name: existing.name,
          academicSessionId: existing.academicSessionId,
          status: existing.status,
        },
      });

      return actionSuccess(`Examination "${existing.name}" was deleted.`);
    });

    if (result.status === "success") {
      revalidateExamPaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to delete examination:", error);
    return actionError(
      "Unable to delete the examination. Please try again.",
    );
  }
}

export async function createExamScheduleAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireExamManager();

  if (!actor) {
    return formErrorState(EXAM_GUEST_READ_ONLY_MESSAGE);
  }

  const parsed = parseExamScheduleForm(formData);

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const { schoolId } = actor;
  const input = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const references = await validateScheduleReferences(tx, schoolId, {
        examId: input.examId,
        classId: input.classId,
        subjectId: input.subjectId,
      });

      if ("error" in references) {
        return references.error;
      }

      const [conflict] = await tx
        .select({ id: examSchedules.id })
        .from(examSchedules)
        .where(
          and(
            eq(examSchedules.schoolId, schoolId),
            eq(examSchedules.examId, input.examId),
            eq(examSchedules.classId, input.classId),
            eq(examSchedules.subjectId, input.subjectId),
          ),
        )
        .limit(1);

      if (conflict) {
        return duplicateScheduleError();
      }

      const [created] = await tx
        .insert(examSchedules)
        .values({
          schoolId,
          examId: input.examId,
          classId: input.classId,
          subjectId: input.subjectId,
          examDate: input.examDate,
          startTime: input.startTime,
          durationMinutes: input.durationMinutes,
          room: input.room,
          maxMarks: input.maxMarks,
          passingMarks: input.passingMarks,
        })
        .returning();

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "exam_schedule.created",
        entityType: "exam_schedule",
        entityId: created.id,
        metadata: {
          examId: input.examId,
          examName: references.exam.name,
          classId: input.classId,
          className: references.schoolClass.name,
          subjectId: input.subjectId,
          subjectName: references.subject.name,
          examDate: input.examDate,
        },
      });

      return formSuccessState("Exam schedule added.");
    });

    if (result.status === "success") {
      revalidateExamPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return duplicateScheduleError();
    }

    console.error("Failed to create exam schedule:", error);
    return formErrorState(
      "Unable to add the exam schedule. Please try again.",
    );
  }
}

export async function updateExamScheduleAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireExamManager();

  if (!actor) {
    return formErrorState(EXAM_GUEST_READ_ONLY_MESSAGE);
  }

  const parsedId = examScheduleIdSchema.safeParse(
    getFormString(formData, "id"),
  );

  if (!parsedId.success) {
    return formErrorState("The selected exam schedule is invalid.");
  }

  const parsed = parseExamScheduleForm(formData);

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const { schoolId } = actor;
  const input = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(examSchedules)
        .where(
          and(
            eq(examSchedules.id, parsedId.data),
            eq(examSchedules.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return formErrorState("The exam schedule no longer exists.");
      }

      const [existingExam] = await tx
        .select({ id: exams.id, status: exams.status })
        .from(exams)
        .where(
          and(
            eq(exams.id, existing.examId),
            eq(exams.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (existingExam?.status === "published") {
        return formErrorState("Published examinations cannot be modified.");
      }

      const references = await validateScheduleReferences(tx, schoolId, {
        examId: input.examId,
        classId: input.classId,
        subjectId: input.subjectId,
      });

      if ("error" in references) {
        return references.error;
      }

      const [conflict] = await tx
        .select({ id: examSchedules.id })
        .from(examSchedules)
        .where(
          and(
            eq(examSchedules.schoolId, schoolId),
            eq(examSchedules.examId, input.examId),
            eq(examSchedules.classId, input.classId),
            eq(examSchedules.subjectId, input.subjectId),
            ne(examSchedules.id, parsedId.data),
          ),
        )
        .limit(1);

      if (conflict) {
        return duplicateScheduleError();
      }

      await tx
        .update(examSchedules)
        .set({
          examId: input.examId,
          classId: input.classId,
          subjectId: input.subjectId,
          examDate: input.examDate,
          startTime: input.startTime,
          durationMinutes: input.durationMinutes,
          room: input.room,
          maxMarks: input.maxMarks,
          passingMarks: input.passingMarks,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(examSchedules.id, parsedId.data),
            eq(examSchedules.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "exam_schedule.updated",
        entityType: "exam_schedule",
        entityId: parsedId.data,
        metadata: {
          previous: {
            examId: existing.examId,
            classId: existing.classId,
            subjectId: existing.subjectId,
            examDate: existing.examDate,
            startTime: existing.startTime,
            durationMinutes: existing.durationMinutes,
            room: existing.room,
            maxMarks: existing.maxMarks,
            passingMarks: existing.passingMarks,
          },
          current: {
            examId: input.examId,
            classId: input.classId,
            subjectId: input.subjectId,
            examDate: input.examDate,
            startTime: input.startTime,
            durationMinutes: input.durationMinutes,
            room: input.room,
            maxMarks: input.maxMarks,
            passingMarks: input.passingMarks,
          },
        },
      });

      return formSuccessState("Exam schedule updated.");
    });

    if (result.status === "success") {
      revalidateExamPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return duplicateScheduleError();
    }

    console.error("Failed to update exam schedule:", error);
    return formErrorState(
      "Unable to update the exam schedule. Please try again.",
    );
  }
}

export async function deleteExamScheduleAction(
  id: string,
): Promise<AcademicActionResult> {
  const actor = await requireExamManager();

  if (!actor) {
    return actionError(EXAM_GUEST_READ_ONLY_MESSAGE);
  }

  const parsedId = examScheduleIdSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid exam schedule.");
  }

  const { schoolId } = actor;

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(examSchedules)
        .where(
          and(
            eq(examSchedules.id, parsedId.data),
            eq(examSchedules.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return actionError("The exam schedule no longer exists.");
      }

      const [exam] = await tx
        .select({ id: exams.id, status: exams.status })
        .from(exams)
        .where(
          and(eq(exams.id, existing.examId), eq(exams.schoolId, schoolId)),
        )
        .limit(1);

      if (exam?.status === "published") {
        return actionError("Published examinations cannot be modified.");
      }

      await tx
        .delete(examSchedules)
        .where(
          and(
            eq(examSchedules.id, existing.id),
            eq(examSchedules.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "exam_schedule.deleted",
        entityType: "exam_schedule",
        entityId: existing.id,
        metadata: {
          examId: existing.examId,
          classId: existing.classId,
          subjectId: existing.subjectId,
          examDate: existing.examDate,
        },
      });

      return actionSuccess("Exam schedule was deleted.");
    });

    if (result.status === "success") {
      revalidateExamPaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to delete exam schedule:", error);
    return actionError(
      "Unable to delete the exam schedule. Please try again.",
    );
  }
}
