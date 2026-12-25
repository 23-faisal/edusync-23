"use server";

import { and, count, eq, ne, or } from "drizzle-orm";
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
  classSchema,
  sectionSchema,
  subjectSchema,
} from "@/lib/academic/validation";
import { db } from "@/lib/db";
import {
  academicSessions,
  auditLogs,
  classes,
  sections,
  subjects,
} from "@/lib/db/schema";
import { z } from "zod";

const idSchema = z.uuid("Invalid academic session.");

function revalidateSessionPaths() {
  revalidatePath("/academic/sessions");
  revalidatePath("/academic/classes");
  revalidatePath("/lists/classes");
}

async function getAcademicSession(id: string) {
  const parsed = idSchema.safeParse(id);

  if (!parsed.success) {
    return null;
  }

  const [session] = await db
    .select()
    .from(academicSessions)
    .where(eq(academicSessions.id, parsed.data))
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
          name: parsed.data.name,
          startDate: parsed.data.startDate,
          endDate: parsed.data.endDate,
          isActive: false,
        })
        .returning();

      await tx.insert(auditLogs).values({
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
    const existing = await getAcademicSession(parsedId.data);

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
        .where(eq(academicSessions.id, parsedId.data));

      await tx.insert(auditLogs).values({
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

  const parsedId = idSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid academic session.");
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [target] = await tx
        .select()
        .from(academicSessions)
        .where(eq(academicSessions.id, parsedId.data))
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
        .where(eq(academicSessions.isActive, true));

      await tx
        .update(academicSessions)
        .set({ isActive: false, updatedAt: new Date() })
        .where(
          and(
            eq(academicSessions.isActive, true),
            ne(academicSessions.id, parsedId.data),
          ),
        );

      await tx
        .update(academicSessions)
        .set({ isActive: true, updatedAt: new Date() })
        .where(eq(academicSessions.id, parsedId.data));

      await tx.insert(auditLogs).values({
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

  const parsedId = idSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid academic session.");
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [target] = await tx
        .select()
        .from(academicSessions)
        .where(eq(academicSessions.id, parsedId.data))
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
        .where(eq(academicSessions.id, target.id));

      await tx.insert(auditLogs).values({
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

  const parsedId = idSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid academic session.");
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [target] = await tx
        .select()
        .from(academicSessions)
        .where(eq(academicSessions.id, parsedId.data))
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
        .where(eq(classes.academicSessionId, target.id));

      if (Number(classCount?.value ?? 0) > 0) {
        return actionError(
          "This session still has classes. Remove or move its classes before deleting it.",
        );
      }

      await tx
        .delete(academicSessions)
        .where(eq(academicSessions.id, target.id));

      await tx.insert(auditLogs).values({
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
        .where(eq(academicSessions.id, parsed.data.academicSessionId))
        .limit(1);

      if (!session) {
        return formErrorState("Select a valid academic session.", {
          academicSessionId: "The selected academic session no longer exists.",
        });
      }

      const [created] = await tx
        .insert(classes)
        .values({
          name: parsed.data.name,
          academicSessionId: parsed.data.academicSessionId,
          isActive: parsed.data.isActive,
        })
        .returning();

      await tx.insert(auditLogs).values({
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
        .where(eq(classes.id, parsedId.data))
        .limit(1);

      if (!existing) {
        return formErrorState("The class no longer exists.");
      }

      const [session] = await tx
        .select({ id: academicSessions.id })
        .from(academicSessions)
        .where(eq(academicSessions.id, parsed.data.academicSessionId))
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
        .where(eq(classes.id, parsedId.data));

      await tx.insert(auditLogs).values({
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

  const parsedId = classIdSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid class.");
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(classes)
        .where(eq(classes.id, parsedId.data))
        .limit(1);

      if (!existing) {
        return actionError("The class no longer exists.");
      }

      await tx.delete(classes).where(eq(classes.id, existing.id));

      await tx.insert(auditLogs).values({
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
        .where(eq(classes.id, parsed.data.classId))
        .limit(1);

      if (!schoolClass) {
        return formErrorState("Select a valid class.", {
          classId: "The selected class no longer exists.",
        });
      }

      const [created] = await tx
        .insert(sections)
        .values({
          classId: parsed.data.classId,
          name: parsed.data.name,
          capacity: parsed.data.capacity,
        })
        .returning();

      await tx.insert(auditLogs).values({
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
        .where(eq(sections.id, parsedId.data))
        .limit(1);

      if (!existing) {
        return formErrorState("The section no longer exists.");
      }

      const [schoolClass] = await tx
        .select({ id: classes.id })
        .from(classes)
        .where(eq(classes.id, parsed.data.classId))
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
        .where(eq(sections.id, parsedId.data));

      await tx.insert(auditLogs).values({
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

  const parsedId = sectionIdSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid section.");
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(sections)
        .where(eq(sections.id, parsedId.data))
        .limit(1);

      if (!existing) {
        return actionError("The section no longer exists.");
      }

      await tx.delete(sections).where(eq(sections.id, existing.id));

      await tx.insert(auditLogs).values({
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
          or(
            eq(subjects.name, parsed.data.name),
            eq(subjects.code, parsed.data.code),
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
          name: parsed.data.name,
          code: parsed.data.code,
          description: parsed.data.description,
          isActive: parsed.data.isActive,
        })
        .returning();

      await tx.insert(auditLogs).values({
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
        .where(eq(subjects.id, parsedId.data))
        .limit(1);

      if (!existing) {
        return formErrorState("The subject no longer exists.");
      }

      const [conflict] = await tx
        .select({ name: subjects.name, code: subjects.code })
        .from(subjects)
        .where(
          and(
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
        .where(eq(subjects.id, parsedId.data));

      await tx.insert(auditLogs).values({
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

  const parsedId = subjectIdSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid subject.");
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(subjects)
        .where(eq(subjects.id, parsedId.data))
        .limit(1);

      if (!existing) {
        return actionError("The subject no longer exists.");
      }

      await tx.delete(subjects).where(eq(subjects.id, existing.id));

      await tx.insert(auditLogs).values({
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
