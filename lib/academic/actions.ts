"use server";

import { and, count, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import {
  actionError,
  actionSuccess,
  formErrorState,
  formSuccessState,
  getFormString,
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
import { academicSessionSchema } from "@/lib/academic/validation";
import { db } from "@/lib/db";
import {
  academicSessions,
  auditLogs,
  classes,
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
