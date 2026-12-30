"use server";

import { and, eq, gte, lte, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  actionError,
  actionSuccess,
  formErrorState,
  formSuccessState,
  getFormBoolean,
  getFormString,
  isUniqueViolation,
  validationErrorState,
} from "@/lib/academic/action-utils";
import type {
  AcademicActionResult,
  AcademicFormState,
} from "@/lib/academic/action-state";
import { db } from "@/lib/db";
import { auditLogs, gradeBands, gradingScales } from "@/lib/db/schema";
import {
  GRADING_GUEST_READ_ONLY_MESSAGE,
  requireGradingManager,
} from "@/lib/grading/access";
import {
  gradeBandSchema,
  gradingScaleSchema,
} from "@/lib/grading/validation";

const gradingScaleIdSchema = z.uuid("Invalid grading scale.");
const gradeBandIdSchema = z.uuid("Invalid grade band.");

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

function revalidateGradingPaths() {
  revalidatePath("/academic/grading");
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

function parseGradingScaleForm(formData: FormData) {
  return gradingScaleSchema.safeParse({
    name: getFormString(formData, "name"),
    isActive: getFormBoolean(formData, "isActive"),
  });
}

function parseGradeBandForm(formData: FormData) {
  return gradeBandSchema.safeParse({
    gradingScaleId: getFormString(formData, "gradingScaleId"),
    grade: getFormString(formData, "grade"),
    minPercentage: parseRequiredNumber(
      getFormString(formData, "minPercentage"),
    ),
    maxPercentage: parseRequiredNumber(
      getFormString(formData, "maxPercentage"),
    ),
    gradePoint: parseOptionalNumber(getFormString(formData, "gradePoint")),
  });
}

function duplicateScaleError(): AcademicFormState {
  return formErrorState(
    "A grading scale with this name already exists in the active school.",
    {
      name: "This grading scale name is already used in the active school.",
    },
  );
}

function duplicateGradeBandError(): AcademicFormState {
  return formErrorState(
    "A grade band with this label already exists in the selected grading scale.",
    {
      grade: "This grade label is already used in the selected grading scale.",
    },
  );
}

function overlappingGradeBandError(): AcademicFormState {
  return formErrorState(
    "Grade band percentage ranges cannot overlap within the same grading scale.",
    {
      minPercentage:
        "This percentage range overlaps with another grade band in the selected grading scale.",
    },
  );
}

async function validateGradingScale(
  tx: Transaction,
  schoolId: string,
  gradingScaleId: string,
): Promise<AcademicFormState | null> {
  const [scale] = await tx
    .select({ id: gradingScales.id })
    .from(gradingScales)
    .where(
      and(
        eq(gradingScales.id, gradingScaleId),
        eq(gradingScales.schoolId, schoolId),
      ),
    )
    .limit(1);

  if (!scale) {
    return formErrorState("Select a valid grading scale.", {
      gradingScaleId:
        "The selected grading scale no longer exists in the active school.",
    });
  }

  return null;
}

export async function createGradingScaleAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireGradingManager();

  if (!actor) {
    return formErrorState(GRADING_GUEST_READ_ONLY_MESSAGE);
  }

  const parsed = parseGradingScaleForm(formData);

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const { schoolId } = actor;
  const input = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const [conflict] = await tx
        .select({ id: gradingScales.id })
        .from(gradingScales)
        .where(
          and(
            eq(gradingScales.schoolId, schoolId),
            eq(gradingScales.name, input.name),
          ),
        )
        .limit(1);

      if (conflict) {
        return duplicateScaleError();
      }

      if (input.isActive) {
        await tx
          .update(gradingScales)
          .set({ isActive: false, updatedAt: new Date() })
          .where(eq(gradingScales.schoolId, schoolId));
      }

      const [created] = await tx
        .insert(gradingScales)
        .values({
          schoolId,
          name: input.name,
          isActive: input.isActive,
        })
        .returning();

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "grading_scale.created",
        entityType: "grading_scale",
        entityId: created.id,
        metadata: {
          name: created.name,
          isActive: created.isActive,
        },
      });

      return formSuccessState("Grading scale created.");
    });

    if (result.status === "success") {
      revalidateGradingPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return duplicateScaleError();
    }

    console.error("Failed to create grading scale:", error);
    return formErrorState(
      "Unable to create the grading scale. Please try again.",
    );
  }
}

export async function updateGradingScaleAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireGradingManager();

  if (!actor) {
    return formErrorState(GRADING_GUEST_READ_ONLY_MESSAGE);
  }

  const parsedId = gradingScaleIdSchema.safeParse(
    getFormString(formData, "id"),
  );

  if (!parsedId.success) {
    return formErrorState("The selected grading scale is invalid.");
  }

  const parsed = parseGradingScaleForm(formData);

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const { schoolId } = actor;
  const input = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(gradingScales)
        .where(
          and(
            eq(gradingScales.id, parsedId.data),
            eq(gradingScales.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return formErrorState("The grading scale no longer exists.");
      }

      const [conflict] = await tx
        .select({ id: gradingScales.id })
        .from(gradingScales)
        .where(
          and(
            eq(gradingScales.schoolId, schoolId),
            eq(gradingScales.name, input.name),
            ne(gradingScales.id, parsedId.data),
          ),
        )
        .limit(1);

      if (conflict) {
        return duplicateScaleError();
      }

      if (input.isActive) {
        await tx
          .update(gradingScales)
          .set({ isActive: false, updatedAt: new Date() })
          .where(
            and(
              eq(gradingScales.schoolId, schoolId),
              ne(gradingScales.id, parsedId.data),
            ),
          );
      }

      await tx
        .update(gradingScales)
        .set({
          name: input.name,
          isActive: input.isActive,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(gradingScales.id, parsedId.data),
            eq(gradingScales.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "grading_scale.updated",
        entityType: "grading_scale",
        entityId: parsedId.data,
        metadata: {
          previous: {
            name: existing.name,
            isActive: existing.isActive,
          },
          current: {
            name: input.name,
            isActive: input.isActive,
          },
        },
      });

      return formSuccessState("Grading scale updated.");
    });

    if (result.status === "success") {
      revalidateGradingPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return duplicateScaleError();
    }

    console.error("Failed to update grading scale:", error);
    return formErrorState(
      "Unable to update the grading scale. Please try again.",
    );
  }
}

export async function activateGradingScaleAction(
  id: string,
): Promise<AcademicActionResult> {
  const actor = await requireGradingManager();

  if (!actor) {
    return actionError(GRADING_GUEST_READ_ONLY_MESSAGE);
  }

  const parsedId = gradingScaleIdSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid grading scale.");
  }

  const { schoolId } = actor;

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({
          id: gradingScales.id,
          name: gradingScales.name,
          isActive: gradingScales.isActive,
        })
        .from(gradingScales)
        .where(
          and(
            eq(gradingScales.id, parsedId.data),
            eq(gradingScales.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return actionError("The grading scale no longer exists.");
      }

      if (existing.isActive) {
        return actionSuccess(
          `Grading scale "${existing.name}" is already active.`,
        );
      }

      await tx
        .update(gradingScales)
        .set({ isActive: false, updatedAt: new Date() })
        .where(
          and(
            eq(gradingScales.schoolId, schoolId),
            ne(gradingScales.id, existing.id),
          ),
        );

      await tx
        .update(gradingScales)
        .set({ isActive: true, updatedAt: new Date() })
        .where(
          and(
            eq(gradingScales.id, existing.id),
            eq(gradingScales.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "grading_scale.activated",
        entityType: "grading_scale",
        entityId: existing.id,
        metadata: {
          name: existing.name,
        },
      });

      return actionSuccess(
        `Grading scale "${existing.name}" is now active.`,
      );
    });

    if (result.status === "success") {
      revalidateGradingPaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to activate grading scale:", error);
    return actionError(
      "Unable to activate the grading scale. Please try again.",
    );
  }
}

export async function deleteGradingScaleAction(
  id: string,
): Promise<AcademicActionResult> {
  const actor = await requireGradingManager();

  if (!actor) {
    return actionError(GRADING_GUEST_READ_ONLY_MESSAGE);
  }

  const parsedId = gradingScaleIdSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid grading scale.");
  }

  const { schoolId } = actor;

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(gradingScales)
        .where(
          and(
            eq(gradingScales.id, parsedId.data),
            eq(gradingScales.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return actionError("The grading scale no longer exists.");
      }

      await tx
        .delete(gradingScales)
        .where(
          and(
            eq(gradingScales.id, existing.id),
            eq(gradingScales.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "grading_scale.deleted",
        entityType: "grading_scale",
        entityId: existing.id,
        metadata: {
          name: existing.name,
          isActive: existing.isActive,
        },
      });

      return actionSuccess(
        `Grading scale "${existing.name}" was deleted.`,
      );
    });

    if (result.status === "success") {
      revalidateGradingPaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to delete grading scale:", error);
    return actionError(
      "Unable to delete the grading scale. Please try again.",
    );
  }
}

export async function createGradeBandAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireGradingManager();

  if (!actor) {
    return formErrorState(GRADING_GUEST_READ_ONLY_MESSAGE);
  }

  const parsed = parseGradeBandForm(formData);

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const { schoolId } = actor;
  const input = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const scaleError = await validateGradingScale(
        tx,
        schoolId,
        input.gradingScaleId,
      );

      if (scaleError) {
        return scaleError;
      }

      const [conflict] = await tx
        .select({ id: gradeBands.id })
        .from(gradeBands)
        .where(
          and(
            eq(gradeBands.schoolId, schoolId),
            eq(gradeBands.gradingScaleId, input.gradingScaleId),
            eq(gradeBands.grade, input.grade),
          ),
        )
        .limit(1);

      if (conflict) {
        return duplicateGradeBandError();
      }

      const [overlap] = await tx
        .select({ id: gradeBands.id })
        .from(gradeBands)
        .where(
          and(
            eq(gradeBands.schoolId, schoolId),
            eq(gradeBands.gradingScaleId, input.gradingScaleId),
            lte(gradeBands.minPercentage, input.maxPercentage),
            gte(gradeBands.maxPercentage, input.minPercentage),
          ),
        )
        .limit(1);

      if (overlap) {
        return overlappingGradeBandError();
      }

      const [created] = await tx
        .insert(gradeBands)
        .values({
          schoolId,
          gradingScaleId: input.gradingScaleId,
          grade: input.grade,
          minPercentage: input.minPercentage,
          maxPercentage: input.maxPercentage,
          gradePoint: input.gradePoint,
        })
        .returning();

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "grade_band.created",
        entityType: "grade_band",
        entityId: created.id,
        metadata: {
          gradingScaleId: created.gradingScaleId,
          grade: created.grade,
          minPercentage: created.minPercentage,
          maxPercentage: created.maxPercentage,
          gradePoint: created.gradePoint,
        },
      });

      return formSuccessState("Grade band created.");
    });

    if (result.status === "success") {
      revalidateGradingPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return duplicateGradeBandError();
    }

    console.error("Failed to create grade band:", error);
    return formErrorState(
      "Unable to create the grade band. Please try again.",
    );
  }
}

export async function updateGradeBandAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireGradingManager();

  if (!actor) {
    return formErrorState(GRADING_GUEST_READ_ONLY_MESSAGE);
  }

  const parsedId = gradeBandIdSchema.safeParse(getFormString(formData, "id"));

  if (!parsedId.success) {
    return formErrorState("The selected grade band is invalid.");
  }

  const parsed = parseGradeBandForm(formData);

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const { schoolId } = actor;
  const input = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(gradeBands)
        .where(
          and(
            eq(gradeBands.id, parsedId.data),
            eq(gradeBands.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return formErrorState("The grade band no longer exists.");
      }

      const scaleError = await validateGradingScale(
        tx,
        schoolId,
        input.gradingScaleId,
      );

      if (scaleError) {
        return scaleError;
      }

      const [conflict] = await tx
        .select({ id: gradeBands.id })
        .from(gradeBands)
        .where(
          and(
            eq(gradeBands.schoolId, schoolId),
            eq(gradeBands.gradingScaleId, input.gradingScaleId),
            eq(gradeBands.grade, input.grade),
            ne(gradeBands.id, parsedId.data),
          ),
        )
        .limit(1);

      if (conflict) {
        return duplicateGradeBandError();
      }

      const [overlap] = await tx
        .select({ id: gradeBands.id })
        .from(gradeBands)
        .where(
          and(
            eq(gradeBands.schoolId, schoolId),
            eq(gradeBands.gradingScaleId, input.gradingScaleId),
            lte(gradeBands.minPercentage, input.maxPercentage),
            gte(gradeBands.maxPercentage, input.minPercentage),
            ne(gradeBands.id, parsedId.data),
          ),
        )
        .limit(1);

      if (overlap) {
        return overlappingGradeBandError();
      }

      await tx
        .update(gradeBands)
        .set({
          gradingScaleId: input.gradingScaleId,
          grade: input.grade,
          minPercentage: input.minPercentage,
          maxPercentage: input.maxPercentage,
          gradePoint: input.gradePoint,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(gradeBands.id, parsedId.data),
            eq(gradeBands.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "grade_band.updated",
        entityType: "grade_band",
        entityId: parsedId.data,
        metadata: {
          previous: {
            gradingScaleId: existing.gradingScaleId,
            grade: existing.grade,
            minPercentage: existing.minPercentage,
            maxPercentage: existing.maxPercentage,
            gradePoint: existing.gradePoint,
          },
          current: {
            gradingScaleId: input.gradingScaleId,
            grade: input.grade,
            minPercentage: input.minPercentage,
            maxPercentage: input.maxPercentage,
            gradePoint: input.gradePoint,
          },
        },
      });

      return formSuccessState("Grade band updated.");
    });

    if (result.status === "success") {
      revalidateGradingPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return duplicateGradeBandError();
    }

    console.error("Failed to update grade band:", error);
    return formErrorState(
      "Unable to update the grade band. Please try again.",
    );
  }
}

export async function deleteGradeBandAction(
  id: string,
): Promise<AcademicActionResult> {
  const actor = await requireGradingManager();

  if (!actor) {
    return actionError(GRADING_GUEST_READ_ONLY_MESSAGE);
  }

  const parsedId = gradeBandIdSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid grade band.");
  }

  const { schoolId } = actor;

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(gradeBands)
        .where(
          and(
            eq(gradeBands.id, parsedId.data),
            eq(gradeBands.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return actionError("The grade band no longer exists.");
      }

      await tx
        .delete(gradeBands)
        .where(
          and(
            eq(gradeBands.id, existing.id),
            eq(gradeBands.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "grade_band.deleted",
        entityType: "grade_band",
        entityId: existing.id,
        metadata: {
          gradingScaleId: existing.gradingScaleId,
          grade: existing.grade,
          minPercentage: existing.minPercentage,
          maxPercentage: existing.maxPercentage,
        },
      });

      return actionSuccess(`Grade band "${existing.grade}" was deleted.`);
    });

    if (result.status === "success") {
      revalidateGradingPaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to delete grade band:", error);
    return actionError("Unable to delete the grade band. Please try again.");
  }
}
