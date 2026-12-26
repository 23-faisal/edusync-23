"use server";

import { and, count, eq, gt, lt, ne, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import {
  actionError,
  actionSuccess,
  formErrorState,
  formSuccessState,
  getFormBoolean,
  getFormString,
  getOptionalFormString,
  isUniqueViolation,
  validationErrorState,
} from "@/lib/academic/action-utils";
import {
  GUEST_READ_ONLY_MESSAGE,
  requireAcademicManager,
} from "@/lib/academic/access";
import type {
  AcademicActionResult,
  AcademicFormState,
} from "@/lib/academic/action-state";
import {
  academicSessionSchema,
  classAssignmentSchema,
  classSchema,
  routineEntrySchema,
  sectionSchema,
  subjectSchema,
  teacherAssignmentSchema,
} from "@/lib/academic/validation";
import { db } from "@/lib/db";
import {
  academicSessions,
  auditLogs,
  classAssignments,
  classes,
  classRoutines,
  sections,
  subjects,
  teacherAssignments,
  teachers,
  type WeekDay,
} from "@/lib/db/schema";
import { z } from "zod";

const idSchema = z.uuid("Invalid academic session.");

function revalidateSessionPaths() {
  revalidatePath("/academic/sessions");
  revalidatePath("/academic/classes");
  revalidatePath("/lists/classes");
}

async function getAcademicSession(schoolId: string, id: string) {
  const parsed = idSchema.safeParse(id);

  if (!parsed.success) {
    return null;
  }

  const [session] = await db
    .select()
    .from(academicSessions)
    .where(
      and(
        eq(academicSessions.id, parsed.data),
        eq(academicSessions.schoolId, schoolId),
      ),
    )
    .limit(1);

  return session ?? null;
}

export async function createAcademicSessionAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireAcademicManager();

  if (!actor) {
    return formErrorState(GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsed = academicSessionSchema.safeParse({
    name: getFormString(formData, "name"),
    startDate: getFormString(formData, "startDate"),
    endDate: getFormString(formData, "endDate"),
  });

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  try {
    await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(academicSessions)
        .values({
          schoolId,
          name: parsed.data.name,
          startDate: parsed.data.startDate,
          endDate: parsed.data.endDate,
          isActive: false,
        })
        .returning();

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "academic_session.created",
        entityType: "academic_session",
        entityId: created.id,
        metadata: {
          name: created.name,
          startDate: created.startDate,
          endDate: created.endDate,
          isActive: created.isActive,
        },
      });
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState("An academic session with this name already exists.", {
        name: "This session name is already in use.",
      });
    }

    console.error("Failed to create academic session:", error);
    return formErrorState("Unable to create the academic session. Please try again.");
  }

  revalidateSessionPaths();

  return formSuccessState("Academic session created.");
}

export async function updateAcademicSessionAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireAcademicManager();

  if (!actor) {
    return formErrorState(GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsedId = idSchema.safeParse(getFormString(formData, "id"));

  if (!parsedId.success) {
    return formErrorState("The selected academic session is invalid.");
  }

  const parsed = academicSessionSchema.safeParse({
    name: getFormString(formData, "name"),
    startDate: getFormString(formData, "startDate"),
    endDate: getFormString(formData, "endDate"),
  });

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  try {
    const existing = await getAcademicSession(schoolId, parsedId.data);

    if (!existing) {
      return formErrorState("The academic session no longer exists.");
    }

    await db.transaction(async (tx) => {
      await tx
        .update(academicSessions)
        .set({
          name: parsed.data.name,
          startDate: parsed.data.startDate,
          endDate: parsed.data.endDate,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(academicSessions.id, parsedId.data),
            eq(academicSessions.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "academic_session.updated",
        entityType: "academic_session",
        entityId: parsedId.data,
        metadata: {
          previous: {
            name: existing.name,
            startDate: existing.startDate,
            endDate: existing.endDate,
          },
          current: {
            name: parsed.data.name,
            startDate: parsed.data.startDate,
            endDate: parsed.data.endDate,
          },
        },
      });
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState("An academic session with this name already exists.", {
        name: "This session name is already in use.",
      });
    }

    console.error("Failed to update academic session:", error);
    return formErrorState("Unable to update the academic session. Please try again.");
  }

  revalidateSessionPaths();

  return formSuccessState("Academic session updated.");
}

export async function activateAcademicSessionAction(
  id: string,
): Promise<AcademicActionResult> {
  const actor = await requireAcademicManager();

  if (!actor) {
    return actionError(GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsedId = idSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid academic session.");
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [target] = await tx
        .select()
        .from(academicSessions)
        .where(
          and(
            eq(academicSessions.id, parsedId.data),
            eq(academicSessions.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!target) {
        return actionError("The academic session no longer exists.");
      }

      if (target.isActive) {
        return actionSuccess("This academic session is already active.");
      }

      const previouslyActive = await tx
        .select({ id: academicSessions.id, name: academicSessions.name })
        .from(academicSessions)
        .where(
          and(
            eq(academicSessions.schoolId, schoolId),
            eq(academicSessions.isActive, true),
          ),
        );

      await tx
        .update(academicSessions)
        .set({ isActive: false, updatedAt: new Date() })
        .where(
          and(
            eq(academicSessions.schoolId, schoolId),
            eq(academicSessions.isActive, true),
            ne(academicSessions.id, parsedId.data),
          ),
        );

      await tx
        .update(academicSessions)
        .set({ isActive: true, updatedAt: new Date() })
        .where(
          and(
            eq(academicSessions.id, parsedId.data),
            eq(academicSessions.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "academic_session.activated",
        entityType: "academic_session",
        entityId: target.id,
        metadata: {
          name: target.name,
          previousStatus: target.isActive,
          newStatus: true,
          deactivatedSessions: previouslyActive.filter(
            (session) => session.id !== target.id,
          ),
        },
      });

      return actionSuccess(`"${target.name}" is now the active academic session.`);
    });

    if (result.status === "success") {
      revalidateSessionPaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to activate academic session:", error);
    return actionError("Unable to activate the academic session. Please try again.");
  }
}

export async function closeAcademicSessionAction(
  id: string,
): Promise<AcademicActionResult> {
  const actor = await requireAcademicManager();

  if (!actor) {
    return actionError(GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsedId = idSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid academic session.");
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [target] = await tx
        .select()
        .from(academicSessions)
        .where(
          and(
            eq(academicSessions.id, parsedId.data),
            eq(academicSessions.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!target) {
        return actionError("The academic session no longer exists.");
      }

      if (!target.isActive) {
        return actionSuccess("This academic session is already closed.");
      }

      await tx
        .update(academicSessions)
        .set({ isActive: false, updatedAt: new Date() })
        .where(
          and(
            eq(academicSessions.id, target.id),
            eq(academicSessions.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "academic_session.closed",
        entityType: "academic_session",
        entityId: target.id,
        metadata: {
          name: target.name,
          previousStatus: true,
          newStatus: false,
        },
      });

      return actionSuccess(`"${target.name}" has been closed.`);
    });

    if (result.status === "success") {
      revalidateSessionPaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to close academic session:", error);
    return actionError("Unable to close the academic session. Please try again.");
  }
}

export async function deleteAcademicSessionAction(
  id: string,
): Promise<AcademicActionResult> {
  const actor = await requireAcademicManager();

  if (!actor) {
    return actionError(GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsedId = idSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid academic session.");
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [target] = await tx
        .select()
        .from(academicSessions)
        .where(
          and(
            eq(academicSessions.id, parsedId.data),
            eq(academicSessions.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!target) {
        return actionError("The academic session no longer exists.");
      }

      if (target.isActive) {
        return actionError("Close the active academic session before deleting it.");
      }

      const [classCount] = await tx
        .select({ value: count() })
        .from(classes)
        .where(
          and(
            eq(classes.academicSessionId, target.id),
            eq(classes.schoolId, schoolId),
          ),
        );

      if (Number(classCount?.value ?? 0) > 0) {
        return actionError(
          "This session still has classes. Remove or move its classes before deleting it.",
        );
      }

      await tx
        .delete(academicSessions)
        .where(
          and(
            eq(academicSessions.id, target.id),
            eq(academicSessions.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "academic_session.deleted",
        entityType: "academic_session",
        entityId: target.id,
        metadata: {
          name: target.name,
          startDate: target.startDate,
          endDate: target.endDate,
        },
      });

      return actionSuccess(`"${target.name}" was deleted.`);
    });

    if (result.status === "success") {
      revalidateSessionPaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to delete academic session:", error);
    return actionError("Unable to delete the academic session. Please try again.");
  }
}

const classIdSchema = z.uuid("Invalid class.");

function revalidateClassPaths() {
  revalidatePath("/academic/classes");
  revalidatePath("/academic/sections");
  revalidatePath("/academic/assignments");
  revalidatePath("/academic/routine");
  revalidatePath("/lists/classes");
  revalidatePath("/lists/lessons");
}

export async function createClassAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireAcademicManager();

  if (!actor) {
    return formErrorState(GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsed = classSchema.safeParse({
    name: getFormString(formData, "name"),
    academicSessionId: getFormString(formData, "academicSessionId"),
    isActive: getFormBoolean(formData, "isActive"),
  });

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [session] = await tx
        .select({ id: academicSessions.id })
        .from(academicSessions)
        .where(
          and(
            eq(academicSessions.id, parsed.data.academicSessionId),
            eq(academicSessions.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!session) {
        return formErrorState("Select a valid academic session.", {
          academicSessionId: "The selected academic session no longer exists.",
        });
      }

      const [created] = await tx
        .insert(classes)
        .values({
          schoolId,
          name: parsed.data.name,
          academicSessionId: parsed.data.academicSessionId,
          isActive: parsed.data.isActive,
        })
        .returning();

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "class.created",
        entityType: "class",
        entityId: created.id,
        metadata: {
          name: created.name,
          academicSessionId: created.academicSessionId,
          isActive: created.isActive,
        },
      });

      return formSuccessState("Class created.");
    });

    if (result.status === "success") {
      revalidateClassPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "A class with this name already exists in that academic session.",
        { name: "This class name is already used in the selected session." },
      );
    }

    console.error("Failed to create class:", error);
    return formErrorState("Unable to create the class. Please try again.");
  }
}

export async function updateClassAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireAcademicManager();

  if (!actor) {
    return formErrorState(GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsedId = classIdSchema.safeParse(getFormString(formData, "id"));

  if (!parsedId.success) {
    return formErrorState("The selected class is invalid.");
  }

  const parsed = classSchema.safeParse({
    name: getFormString(formData, "name"),
    academicSessionId: getFormString(formData, "academicSessionId"),
    isActive: getFormBoolean(formData, "isActive"),
  });

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(classes)
        .where(
          and(
            eq(classes.id, parsedId.data),
            eq(classes.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return formErrorState("The class no longer exists.");
      }

      const [session] = await tx
        .select({ id: academicSessions.id })
        .from(academicSessions)
        .where(
          and(
            eq(academicSessions.id, parsed.data.academicSessionId),
            eq(academicSessions.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!session) {
        return formErrorState("Select a valid academic session.", {
          academicSessionId: "The selected academic session no longer exists.",
        });
      }

      await tx
        .update(classes)
        .set({
          name: parsed.data.name,
          academicSessionId: parsed.data.academicSessionId,
          isActive: parsed.data.isActive,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(classes.id, parsedId.data),
            eq(classes.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "class.updated",
        entityType: "class",
        entityId: parsedId.data,
        metadata: {
          previous: {
            name: existing.name,
            academicSessionId: existing.academicSessionId,
            isActive: existing.isActive,
          },
          current: {
            name: parsed.data.name,
            academicSessionId: parsed.data.academicSessionId,
            isActive: parsed.data.isActive,
          },
        },
      });

      return formSuccessState("Class updated.");
    });

    if (result.status === "success") {
      revalidateClassPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "A class with this name already exists in that academic session.",
        { name: "This class name is already used in the selected session." },
      );
    }

    console.error("Failed to update class:", error);
    return formErrorState("Unable to update the class. Please try again.");
  }
}

export async function deleteClassAction(
  id: string,
): Promise<AcademicActionResult> {
  const actor = await requireAcademicManager();

  if (!actor) {
    return actionError(GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsedId = classIdSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid class.");
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(classes)
        .where(
          and(
            eq(classes.id, parsedId.data),
            eq(classes.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return actionError("The class no longer exists.");
      }

      await tx
        .delete(classes)
        .where(
          and(
            eq(classes.id, existing.id),
            eq(classes.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "class.deleted",
        entityType: "class",
        entityId: existing.id,
        metadata: {
          name: existing.name,
          academicSessionId: existing.academicSessionId,
          isActive: existing.isActive,
        },
      });

      return actionSuccess(`"${existing.name}" was deleted.`);
    });

    if (result.status === "success") {
      revalidateClassPaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to delete class:", error);
    return actionError("Unable to delete the class. Please try again.");
  }
}

const sectionIdSchema = z.uuid("Invalid section.");

function parseSectionCapacity(value: string): number | null {
  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  return Number(trimmed);
}

function revalidateSectionPaths() {
  revalidatePath("/academic/sections");
  revalidatePath("/academic/assignments");
  revalidatePath("/academic/routine");
  revalidatePath("/lists/classes");
  revalidatePath("/lists/lessons");
}

export async function createSectionAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireAcademicManager();

  if (!actor) {
    return formErrorState(GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsed = sectionSchema.safeParse({
    classId: getFormString(formData, "classId"),
    name: getFormString(formData, "name"),
    capacity: parseSectionCapacity(getFormString(formData, "capacity")),
  });

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [schoolClass] = await tx
        .select({ id: classes.id })
        .from(classes)
        .where(
          and(
            eq(classes.id, parsed.data.classId),
            eq(classes.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!schoolClass) {
        return formErrorState("Select a valid class.", {
          classId: "The selected class no longer exists.",
        });
      }

      const [created] = await tx
        .insert(sections)
        .values({
          schoolId,
          classId: parsed.data.classId,
          name: parsed.data.name,
          capacity: parsed.data.capacity,
        })
        .returning();

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "section.created",
        entityType: "section",
        entityId: created.id,
        metadata: {
          classId: created.classId,
          name: created.name,
          capacity: created.capacity,
        },
      });

      return formSuccessState("Section created.");
    });

    if (result.status === "success") {
      revalidateSectionPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "This class already has a section with that name.",
        { name: "This section name is already used in the selected class." },
      );
    }

    console.error("Failed to create section:", error);
    return formErrorState("Unable to create the section. Please try again.");
  }
}

export async function updateSectionAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireAcademicManager();

  if (!actor) {
    return formErrorState(GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsedId = sectionIdSchema.safeParse(getFormString(formData, "id"));

  if (!parsedId.success) {
    return formErrorState("The selected section is invalid.");
  }

  const parsed = sectionSchema.safeParse({
    classId: getFormString(formData, "classId"),
    name: getFormString(formData, "name"),
    capacity: parseSectionCapacity(getFormString(formData, "capacity")),
  });

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(sections)
        .where(
          and(
            eq(sections.id, parsedId.data),
            eq(sections.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return formErrorState("The section no longer exists.");
      }

      const [schoolClass] = await tx
        .select({ id: classes.id })
        .from(classes)
        .where(
          and(
            eq(classes.id, parsed.data.classId),
            eq(classes.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!schoolClass) {
        return formErrorState("Select a valid class.", {
          classId: "The selected class no longer exists.",
        });
      }

      await tx
        .update(sections)
        .set({
          classId: parsed.data.classId,
          name: parsed.data.name,
          capacity: parsed.data.capacity,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(sections.id, parsedId.data),
            eq(sections.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "section.updated",
        entityType: "section",
        entityId: parsedId.data,
        metadata: {
          previous: {
            classId: existing.classId,
            name: existing.name,
            capacity: existing.capacity,
          },
          current: {
            classId: parsed.data.classId,
            name: parsed.data.name,
            capacity: parsed.data.capacity,
          },
        },
      });

      return formSuccessState("Section updated.");
    });

    if (result.status === "success") {
      revalidateSectionPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "This class already has a section with that name.",
        { name: "This section name is already used in the selected class." },
      );
    }

    console.error("Failed to update section:", error);
    return formErrorState("Unable to update the section. Please try again.");
  }
}

export async function deleteSectionAction(
  id: string,
): Promise<AcademicActionResult> {
  const actor = await requireAcademicManager();

  if (!actor) {
    return actionError(GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsedId = sectionIdSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid section.");
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(sections)
        .where(
          and(
            eq(sections.id, parsedId.data),
            eq(sections.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return actionError("The section no longer exists.");
      }

      await tx
        .delete(sections)
        .where(
          and(
            eq(sections.id, existing.id),
            eq(sections.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "section.deleted",
        entityType: "section",
        entityId: existing.id,
        metadata: {
          classId: existing.classId,
          name: existing.name,
          capacity: existing.capacity,
        },
      });

      return actionSuccess(`Section "${existing.name}" was deleted.`);
    });

    if (result.status === "success") {
      revalidateSectionPaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to delete section:", error);
    return actionError("Unable to delete the section. Please try again.");
  }
}

const subjectIdSchema = z.uuid("Invalid subject.");

function revalidateSubjectPaths() {
  revalidatePath("/academic/subjects");
  revalidatePath("/academic/assignments");
  revalidatePath("/academic/routine");
  revalidatePath("/lists/subjects");
  revalidatePath("/lists/lessons");
}

export async function createSubjectAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireAcademicManager();

  if (!actor) {
    return formErrorState(GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsed = subjectSchema.safeParse({
    name: getFormString(formData, "name"),
    code: getFormString(formData, "code").trim().toUpperCase(),
    description: getOptionalFormString(formData, "description"),
    isActive: getFormBoolean(formData, "isActive"),
  });

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [conflict] = await tx
        .select({ name: subjects.name, code: subjects.code })
        .from(subjects)
        .where(
          and(
            eq(subjects.schoolId, schoolId),
            or(
              eq(subjects.name, parsed.data.name),
              eq(subjects.code, parsed.data.code),
            ),
          ),
        )
        .limit(1);

      if (conflict) {
        const fieldErrors: Record<string, string> = {};
        if (conflict.name === parsed.data.name) {
          fieldErrors.name = "A subject with this name already exists.";
        }
        if (conflict.code === parsed.data.code) {
          fieldErrors.code = "A subject with this code already exists.";
        }
        return formErrorState("A matching subject already exists.", fieldErrors);
      }

      const [created] = await tx
        .insert(subjects)
        .values({
          schoolId,
          name: parsed.data.name,
          code: parsed.data.code,
          description: parsed.data.description,
          isActive: parsed.data.isActive,
        })
        .returning();

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "subject.created",
        entityType: "subject",
        entityId: created.id,
        metadata: {
          name: created.name,
          code: created.code,
          description: created.description,
          isActive: created.isActive,
        },
      });

      return formSuccessState("Subject created.");
    });

    if (result.status === "success") {
      revalidateSubjectPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "A subject with this name or code already exists.",
      );
    }

    console.error("Failed to create subject:", error);
    return formErrorState("Unable to create the subject. Please try again.");
  }
}

export async function updateSubjectAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireAcademicManager();

  if (!actor) {
    return formErrorState(GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsedId = subjectIdSchema.safeParse(getFormString(formData, "id"));

  if (!parsedId.success) {
    return formErrorState("The selected subject is invalid.");
  }

  const parsed = subjectSchema.safeParse({
    name: getFormString(formData, "name"),
    code: getFormString(formData, "code").trim().toUpperCase(),
    description: getOptionalFormString(formData, "description"),
    isActive: getFormBoolean(formData, "isActive"),
  });

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(subjects)
        .where(
          and(
            eq(subjects.id, parsedId.data),
            eq(subjects.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return formErrorState("The subject no longer exists.");
      }

      const [conflict] = await tx
        .select({ name: subjects.name, code: subjects.code })
        .from(subjects)
        .where(
          and(
            eq(subjects.schoolId, schoolId),
            ne(subjects.id, parsedId.data),
            or(
              eq(subjects.name, parsed.data.name),
              eq(subjects.code, parsed.data.code),
            ),
          ),
        )
        .limit(1);

      if (conflict) {
        const fieldErrors: Record<string, string> = {};
        if (conflict.name === parsed.data.name) {
          fieldErrors.name = "A subject with this name already exists.";
        }
        if (conflict.code === parsed.data.code) {
          fieldErrors.code = "A subject with this code already exists.";
        }
        return formErrorState("A matching subject already exists.", fieldErrors);
      }

      await tx
        .update(subjects)
        .set({
          name: parsed.data.name,
          code: parsed.data.code,
          description: parsed.data.description,
          isActive: parsed.data.isActive,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(subjects.id, parsedId.data),
            eq(subjects.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "subject.updated",
        entityType: "subject",
        entityId: parsedId.data,
        metadata: {
          previous: {
            name: existing.name,
            code: existing.code,
            description: existing.description,
            isActive: existing.isActive,
          },
          current: {
            name: parsed.data.name,
            code: parsed.data.code,
            description: parsed.data.description,
            isActive: parsed.data.isActive,
          },
        },
      });

      return formSuccessState("Subject updated.");
    });

    if (result.status === "success") {
      revalidateSubjectPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "A subject with this name or code already exists.",
      );
    }

    console.error("Failed to update subject:", error);
    return formErrorState("Unable to update the subject. Please try again.");
  }
}

export async function deleteSubjectAction(
  id: string,
): Promise<AcademicActionResult> {
  const actor = await requireAcademicManager();

  if (!actor) {
    return actionError(GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsedId = subjectIdSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid subject.");
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(subjects)
        .where(
          and(
            eq(subjects.id, parsedId.data),
            eq(subjects.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return actionError("The subject no longer exists.");
      }

      await tx
        .delete(subjects)
        .where(
          and(
            eq(subjects.id, existing.id),
            eq(subjects.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "subject.deleted",
        entityType: "subject",
        entityId: existing.id,
        metadata: {
          name: existing.name,
          code: existing.code,
          description: existing.description,
          isActive: existing.isActive,
        },
      });

      return actionSuccess(`"${existing.name}" was deleted.`);
    });

    if (result.status === "success") {
      revalidateSubjectPaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to delete subject:", error);
    return actionError("Unable to delete the subject. Please try again.");
  }
}

const classAssignmentIdSchema = z.uuid("Invalid class assignment.");
const teacherAssignmentIdSchema = z.uuid("Invalid teacher assignment.");
const routineIdSchema = z.uuid("Invalid routine entry.");

function revalidateAssignmentPaths() {
  revalidatePath("/academic/assignments");
  revalidatePath("/academic/routine");
}

function revalidateRoutinePaths() {
  revalidatePath("/academic/routine");
  revalidatePath("/academic/assignments");
  revalidatePath("/lists/lessons");
}

async function validateClassSection(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  schoolId: string,
  classId: string,
  sectionId: string,
): Promise<Partial<Record<string, string>> | null> {
  const [section] = await tx
    .select({ id: sections.id, classId: sections.classId })
    .from(sections)
    .where(
      and(
        eq(sections.id, sectionId),
        eq(sections.schoolId, schoolId),
      ),
    )
    .limit(1);

  if (!section || section.classId !== classId) {
    return {
      sectionId: "Select a section that belongs to the selected class.",
    };
  }

  return null;
}

export async function createClassAssignmentAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireAcademicManager();

  if (!actor) {
    return formErrorState(GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsed = classAssignmentSchema.safeParse({
    teacherId: getFormString(formData, "teacherId"),
    classId: getFormString(formData, "classId"),
    sectionId: getFormString(formData, "sectionId"),
  });

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [teacher] = await tx
        .select({ id: teachers.id })
        .from(teachers)
        .where(
          and(
            eq(teachers.id, parsed.data.teacherId),
            eq(teachers.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!teacher) {
        return formErrorState("Select a valid teacher.", {
          teacherId: "The selected teacher no longer exists.",
        });
      }

      const sectionError = await validateClassSection(
        tx,
        schoolId,
        parsed.data.classId,
        parsed.data.sectionId,
      );

      if (sectionError) {
        return formErrorState(
          "Select a valid class and section.",
          sectionError,
        );
      }

      const [existing] = await tx
        .select({ id: classAssignments.id })
        .from(classAssignments)
        .where(
          and(
            eq(classAssignments.schoolId, schoolId),
            eq(classAssignments.classId, parsed.data.classId),
            eq(classAssignments.sectionId, parsed.data.sectionId),
          ),
        )
        .limit(1);

      if (existing) {
        return formErrorState(
          "This class and section already has a class teacher.",
          {
            sectionId:
              "Remove the existing class teacher assignment before adding another.",
          },
        );
      }

      const [created] = await tx
        .insert(classAssignments)
        .values({ ...parsed.data, schoolId })
        .returning();

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "class_assignment.created",
        entityType: "class_assignment",
        entityId: created.id,
        metadata: {
          teacherId: created.teacherId,
          classId: created.classId,
          sectionId: created.sectionId,
        },
      });

      return formSuccessState("Class teacher assigned.");
    });

    if (result.status === "success") {
      revalidateAssignmentPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "This class and section already has a class teacher.",
        { sectionId: "Remove the existing class teacher assignment first." },
      );
    }

    console.error("Failed to create class assignment:", error);
    return formErrorState(
      "Unable to assign the class teacher. Please try again.",
    );
  }
}

export async function deleteClassAssignmentAction(
  id: string,
): Promise<AcademicActionResult> {
  const actor = await requireAcademicManager();

  if (!actor) {
    return actionError(GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsedId = classAssignmentIdSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid class assignment.");
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(classAssignments)
        .where(
          and(
            eq(classAssignments.id, parsedId.data),
            eq(classAssignments.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return actionError("The class teacher assignment no longer exists.");
      }

      await tx
        .delete(classAssignments)
        .where(
          and(
            eq(classAssignments.id, existing.id),
            eq(classAssignments.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "class_assignment.deleted",
        entityType: "class_assignment",
        entityId: existing.id,
        metadata: {
          teacherId: existing.teacherId,
          classId: existing.classId,
          sectionId: existing.sectionId,
        },
      });

      return actionSuccess("Class teacher assignment removed.");
    });

    if (result.status === "success") {
      revalidateAssignmentPaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to delete class assignment:", error);
    return actionError(
      "Unable to remove the class teacher assignment. Please try again.",
    );
  }
}

export async function createTeacherAssignmentAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireAcademicManager();

  if (!actor) {
    return formErrorState(GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsed = teacherAssignmentSchema.safeParse({
    teacherId: getFormString(formData, "teacherId"),
    subjectId: getFormString(formData, "subjectId"),
    classId: getFormString(formData, "classId"),
    sectionId: getFormString(formData, "sectionId"),
  });

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [teacher] = await tx
        .select({ id: teachers.id })
        .from(teachers)
        .where(
          and(
            eq(teachers.id, parsed.data.teacherId),
            eq(teachers.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!teacher) {
        return formErrorState("Select a valid teacher.", {
          teacherId: "The selected teacher no longer exists.",
        });
      }

      const [subject] = await tx
        .select({ id: subjects.id })
        .from(subjects)
        .where(
          and(
            eq(subjects.id, parsed.data.subjectId),
            eq(subjects.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!subject) {
        return formErrorState("Select a valid subject.", {
          subjectId: "The selected subject no longer exists.",
        });
      }

      const sectionError = await validateClassSection(
        tx,
        schoolId,
        parsed.data.classId,
        parsed.data.sectionId,
      );

      if (sectionError) {
        return formErrorState(
          "Select a valid class and section.",
          sectionError,
        );
      }

      const [existing] = await tx
        .select({ id: teacherAssignments.id })
        .from(teacherAssignments)
        .where(
          and(
            eq(teacherAssignments.schoolId, schoolId),
            eq(teacherAssignments.teacherId, parsed.data.teacherId),
            eq(teacherAssignments.subjectId, parsed.data.subjectId),
            eq(teacherAssignments.classId, parsed.data.classId),
            eq(teacherAssignments.sectionId, parsed.data.sectionId),
          ),
        )
        .limit(1);

      if (existing) {
        return formErrorState(
          "This teacher is already assigned to that subject for this class and section.",
          { subjectId: "This subject assignment already exists." },
        );
      }

      const [created] = await tx
        .insert(teacherAssignments)
        .values({ ...parsed.data, schoolId })
        .returning();

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "teacher_assignment.created",
        entityType: "teacher_assignment",
        entityId: created.id,
        metadata: {
          teacherId: created.teacherId,
          subjectId: created.subjectId,
          classId: created.classId,
          sectionId: created.sectionId,
        },
      });

      return formSuccessState("Subject teacher assigned.");
    });

    if (result.status === "success") {
      revalidateAssignmentPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "This teacher is already assigned to that subject for this class and section.",
        { subjectId: "This subject assignment already exists." },
      );
    }

    console.error("Failed to create teacher assignment:", error);
    return formErrorState(
      "Unable to assign the subject teacher. Please try again.",
    );
  }
}

export async function deleteTeacherAssignmentAction(
  id: string,
): Promise<AcademicActionResult> {
  const actor = await requireAcademicManager();

  if (!actor) {
    return actionError(GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsedId = teacherAssignmentIdSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid teacher assignment.");
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(teacherAssignments)
        .where(
          and(
            eq(teacherAssignments.id, parsedId.data),
            eq(teacherAssignments.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return actionError("The subject teacher assignment no longer exists.");
      }

      await tx
        .delete(teacherAssignments)
        .where(
          and(
            eq(teacherAssignments.id, existing.id),
            eq(teacherAssignments.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "teacher_assignment.deleted",
        entityType: "teacher_assignment",
        entityId: existing.id,
        metadata: {
          teacherId: existing.teacherId,
          subjectId: existing.subjectId,
          classId: existing.classId,
          sectionId: existing.sectionId,
        },
      });

      return actionSuccess("Subject teacher assignment removed.");
    });

    if (result.status === "success") {
      revalidateAssignmentPaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to delete teacher assignment:", error);
    return actionError(
      "Unable to remove the subject teacher assignment. Please try again.",
    );
  }
}

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function findRoutineConflict(
  tx: Transaction,
  schoolId: string,
  data: {
    classId: string;
    sectionId: string;
    teacherId: string | null;
    dayOfWeek: WeekDay;
    startTime: string;
    endTime: string;
  },
  excludeId?: string,
) {
  const classConflictConditions = [
    eq(classRoutines.schoolId, schoolId),
    eq(classRoutines.classId, data.classId),
    eq(classRoutines.sectionId, data.sectionId),
    eq(classRoutines.dayOfWeek, data.dayOfWeek),
    lt(classRoutines.startTime, data.endTime),
    gt(classRoutines.endTime, data.startTime),
  ];

  if (excludeId) {
    classConflictConditions.push(ne(classRoutines.id, excludeId));
  }

  const [classConflict] = await tx
    .select({ id: classRoutines.id })
    .from(classRoutines)
    .where(and(...classConflictConditions))
    .limit(1);

  if (classConflict) {
    return {
      field: "startTime" as const,
      message: "This class and section already has a lesson during this time.",
    };
  }

  if (data.teacherId) {
    const teacherConflictConditions = [
      eq(classRoutines.schoolId, schoolId),
      eq(classRoutines.teacherId, data.teacherId),
      eq(classRoutines.dayOfWeek, data.dayOfWeek),
      lt(classRoutines.startTime, data.endTime),
      gt(classRoutines.endTime, data.startTime),
    ];

    if (excludeId) {
      teacherConflictConditions.push(ne(classRoutines.id, excludeId));
    }

    const [teacherConflict] = await tx
      .select({ id: classRoutines.id })
      .from(classRoutines)
      .where(and(...teacherConflictConditions))
      .limit(1);

    if (teacherConflict) {
      return {
        field: "teacherId" as const,
        message: "This teacher is already scheduled for another lesson at this time.",
      };
    }
  }

  return null;
}

async function validateRoutineReferences(
  tx: Transaction,
  schoolId: string,
  data: {
    classId: string;
    sectionId: string;
    subjectId: string;
    teacherId: string | null;
  },
): Promise<Partial<Record<string, string>> | null> {
  const [schoolClass] = await tx
    .select({ id: classes.id })
    .from(classes)
    .where(
      and(
        eq(classes.id, data.classId),
        eq(classes.schoolId, schoolId),
      ),
    )
    .limit(1);

  if (!schoolClass) {
    return { classId: "The selected class no longer exists." };
  }

  const sectionError = await validateClassSection(
    tx,
    schoolId,
    data.classId,
    data.sectionId,
  );

  if (sectionError) {
    return sectionError;
  }

  const [subject] = await tx
    .select({ id: subjects.id })
    .from(subjects)
    .where(
      and(
        eq(subjects.id, data.subjectId),
        eq(subjects.schoolId, schoolId),
      ),
    )
    .limit(1);

  if (!subject) {
    return { subjectId: "The selected subject no longer exists." };
  }

  if (data.teacherId) {
    const [teacher] = await tx
      .select({ id: teachers.id })
      .from(teachers)
      .where(
        and(
          eq(teachers.id, data.teacherId),
          eq(teachers.schoolId, schoolId),
        ),
      )
      .limit(1);

    if (!teacher) {
      return { teacherId: "The selected teacher no longer exists." };
    }
  }

  return null;
}

function parseRoutineFormData(formData: FormData) {
  return {
    classId: getFormString(formData, "classId"),
    sectionId: getFormString(formData, "sectionId"),
    subjectId: getFormString(formData, "subjectId"),
    teacherId: getOptionalFormString(formData, "teacherId"),
    dayOfWeek: getFormString(formData, "dayOfWeek"),
    startTime: getFormString(formData, "startTime"),
    endTime: getFormString(formData, "endTime"),
    room: getOptionalFormString(formData, "room"),
  };
}

export async function createRoutineEntryAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireAcademicManager();

  if (!actor) {
    return formErrorState(GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsed = routineEntrySchema.safeParse(parseRoutineFormData(formData));

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  try {
    const result = await db.transaction(async (tx) => {
      const referenceError = await validateRoutineReferences(
        tx,
        schoolId,
        parsed.data,
      );

      if (referenceError) {
        return formErrorState(
          "Select valid class, section, subject, and teacher options.",
          referenceError,
        );
      }

      const conflict = await findRoutineConflict(tx, schoolId, parsed.data);

      if (conflict) {
        return formErrorState(conflict.message, {
          [conflict.field]: conflict.message,
        });
      }

      const [created] = await tx
        .insert(classRoutines)
        .values({ ...parsed.data, schoolId })
        .returning();

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "class_routine.created",
        entityType: "class_routine",
        entityId: created.id,
        metadata: {
          classId: created.classId,
          sectionId: created.sectionId,
          subjectId: created.subjectId,
          teacherId: created.teacherId,
          dayOfWeek: created.dayOfWeek,
          startTime: created.startTime,
          endTime: created.endTime,
          room: created.room,
        },
      });

      return formSuccessState("Routine lesson added.");
    });

    if (result.status === "success") {
      revalidateRoutinePaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "This class and section already has a lesson starting at that time.",
        { startTime: "A lesson already starts at this time." },
      );
    }

    console.error("Failed to create routine entry:", error);
    return formErrorState("Unable to add the routine lesson. Please try again.");
  }
}

export async function updateRoutineEntryAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireAcademicManager();

  if (!actor) {
    return formErrorState(GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsedId = routineIdSchema.safeParse(getFormString(formData, "id"));

  if (!parsedId.success) {
    return formErrorState("The selected routine entry is invalid.");
  }

  const parsed = routineEntrySchema.safeParse(parseRoutineFormData(formData));

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(classRoutines)
        .where(
          and(
            eq(classRoutines.id, parsedId.data),
            eq(classRoutines.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return formErrorState("The routine lesson no longer exists.");
      }

      const referenceError = await validateRoutineReferences(
        tx,
        schoolId,
        parsed.data,
      );

      if (referenceError) {
        return formErrorState(
          "Select valid class, section, subject, and teacher options.",
          referenceError,
        );
      }

      const conflict = await findRoutineConflict(
        tx,
        schoolId,
        parsed.data,
        parsedId.data,
      );

      if (conflict) {
        return formErrorState(conflict.message, {
          [conflict.field]: conflict.message,
        });
      }

      await tx
        .update(classRoutines)
        .set({
          ...parsed.data,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(classRoutines.id, parsedId.data),
            eq(classRoutines.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "class_routine.updated",
        entityType: "class_routine",
        entityId: parsedId.data,
        metadata: {
          previous: {
            classId: existing.classId,
            sectionId: existing.sectionId,
            subjectId: existing.subjectId,
            teacherId: existing.teacherId,
            dayOfWeek: existing.dayOfWeek,
            startTime: existing.startTime,
            endTime: existing.endTime,
            room: existing.room,
          },
          current: parsed.data,
        },
      });

      return formSuccessState("Routine lesson updated.");
    });

    if (result.status === "success") {
      revalidateRoutinePaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "This class and section already has a lesson starting at that time.",
        { startTime: "A lesson already starts at this time." },
      );
    }

    console.error("Failed to update routine entry:", error);
    return formErrorState(
      "Unable to update the routine lesson. Please try again.",
    );
  }
}

export async function deleteRoutineEntryAction(
  id: string,
): Promise<AcademicActionResult> {
  const actor = await requireAcademicManager();

  if (!actor) {
    return actionError(GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsedId = routineIdSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid routine entry.");
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(classRoutines)
        .where(
          and(
            eq(classRoutines.id, parsedId.data),
            eq(classRoutines.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return actionError("The routine lesson no longer exists.");
      }

      await tx
        .delete(classRoutines)
        .where(
          and(
            eq(classRoutines.id, existing.id),
            eq(classRoutines.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "class_routine.deleted",
        entityType: "class_routine",
        entityId: existing.id,
        metadata: {
          classId: existing.classId,
          sectionId: existing.sectionId,
          subjectId: existing.subjectId,
          teacherId: existing.teacherId,
          dayOfWeek: existing.dayOfWeek,
          startTime: existing.startTime,
          endTime: existing.endTime,
          room: existing.room,
        },
      });

      return actionSuccess("Routine lesson removed.");
    });

    if (result.status === "success") {
      revalidateRoutinePaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to delete routine entry:", error);
    return actionError(
      "Unable to remove the routine lesson. Please try again.",
    );
  }
}
