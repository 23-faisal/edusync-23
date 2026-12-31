"use server";

import { and, eq, isNull, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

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
import type {
  AcademicActionResult,
  AcademicFormState,
} from "@/lib/academic/action-state";
import { db } from "@/lib/db";
import {
  academicSessions,
  auditLogs,
  classes,
  feeCategories,
  feeStructures,
  studentFees,
} from "@/lib/db/schema";
import {
  FEES_GUEST_READ_ONLY_MESSAGE,
  requireFeesManager,
} from "@/lib/fees/access";
import {
  feeCategorySchema,
  feeStructureSchema,
  type FeeStructureInput,
} from "@/lib/fees/validation";

const feeCategoryIdSchema = z.uuid("Invalid fee category.");
const feeStructureIdSchema = z.uuid("Invalid fee structure.");

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

function revalidateFeesPaths() {
  revalidatePath("/fees");
  revalidatePath("/accounts");
}

function parseRequiredNumber(value: string): number {
  const trimmed = value.trim();

  if (!trimmed) {
    return Number.NaN;
  }

  return Number(trimmed);
}

function parseFeeCategoryForm(formData: FormData) {
  return feeCategorySchema.safeParse({
    name: getFormString(formData, "name"),
    description: getOptionalFormString(formData, "description"),
    isActive: getFormBoolean(formData, "isActive"),
  });
}

function parseFeeStructureForm(formData: FormData) {
  return feeStructureSchema.safeParse({
    categoryId: getFormString(formData, "categoryId"),
    academicSessionId: getFormString(formData, "academicSessionId"),
    classId: getOptionalFormString(formData, "classId"),
    name: getFormString(formData, "name"),
    amount: parseRequiredNumber(getFormString(formData, "amount")),
    frequency: getFormString(formData, "frequency"),
    dueDate: getOptionalFormString(formData, "dueDate"),
    isActive: getFormBoolean(formData, "isActive"),
  });
}

function duplicateCategoryError(): AcademicFormState {
  return formErrorState(
    "A fee category with this name already exists in the active school.",
    {
      name: "This fee category name is already used in the active school.",
    },
  );
}

function duplicateStructureError(): AcademicFormState {
  return formErrorState(
    "A fee structure with this name already exists for the selected category, session, and class.",
    {
      name: "This fee structure name is already used for the selected category, session, and class.",
    },
  );
}

function structureScopeCondition(
  schoolId: string,
  input: FeeStructureInput,
  excludeId?: string,
) {
  const conditions = [
    eq(feeStructures.schoolId, schoolId),
    eq(feeStructures.academicSessionId, input.academicSessionId),
    eq(feeStructures.categoryId, input.categoryId),
    input.classId
      ? eq(feeStructures.classId, input.classId)
      : isNull(feeStructures.classId),
    eq(feeStructures.name, input.name),
  ];

  if (excludeId) {
    conditions.push(ne(feeStructures.id, excludeId));
  }

  return and(...conditions);
}

async function validateFeeStructureReferences(
  tx: Transaction,
  schoolId: string,
  input: FeeStructureInput,
): Promise<AcademicFormState | null> {
  const [category] = await tx
    .select({ id: feeCategories.id })
    .from(feeCategories)
    .where(
      and(
        eq(feeCategories.id, input.categoryId),
        eq(feeCategories.schoolId, schoolId),
      ),
    )
    .limit(1);

  if (!category) {
    return formErrorState("Select a valid fee category.", {
      categoryId:
        "The selected fee category no longer exists in the active school.",
    });
  }

  const [session] = await tx
    .select({ id: academicSessions.id })
    .from(academicSessions)
    .where(
      and(
        eq(academicSessions.id, input.academicSessionId),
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

  if (input.classId) {
    const [classRow] = await tx
      .select({
        id: classes.id,
        academicSessionId: classes.academicSessionId,
      })
      .from(classes)
      .where(
        and(eq(classes.id, input.classId), eq(classes.schoolId, schoolId)),
      )
      .limit(1);

    if (!classRow) {
      return formErrorState("Select a valid class.", {
        classId: "The selected class no longer exists in the active school.",
      });
    }

    if (classRow.academicSessionId !== input.academicSessionId) {
      return formErrorState(
        "The selected class does not belong to the selected academic session.",
        {
          classId: "Choose a class that belongs to the selected academic session.",
        },
      );
    }
  }

  return null;
}

function structureAuditValues(input: FeeStructureInput) {
  return {
    categoryId: input.categoryId,
    academicSessionId: input.academicSessionId,
    classId: input.classId,
    name: input.name,
    amount: input.amount,
    frequency: input.frequency,
    dueDate: input.dueDate,
    isActive: input.isActive,
  };
}

export async function createFeeCategoryAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireFeesManager();

  if (!actor) {
    return formErrorState(FEES_GUEST_READ_ONLY_MESSAGE);
  }

  const parsed = parseFeeCategoryForm(formData);

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const { schoolId } = actor;
  const input = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const [conflict] = await tx
        .select({ id: feeCategories.id })
        .from(feeCategories)
        .where(
          and(
            eq(feeCategories.schoolId, schoolId),
            eq(feeCategories.name, input.name),
          ),
        )
        .limit(1);

      if (conflict) {
        return duplicateCategoryError();
      }

      const [created] = await tx
        .insert(feeCategories)
        .values({
          schoolId,
          name: input.name,
          description: input.description,
          isActive: input.isActive,
        })
        .returning();

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "fee_category.created",
        entityType: "fee_category",
        entityId: created.id,
        metadata: {
          name: created.name,
          description: created.description,
          isActive: created.isActive,
        },
      });

      return formSuccessState("Fee category created.");
    });

    if (result.status === "success") {
      revalidateFeesPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return duplicateCategoryError();
    }

    console.error("Failed to create fee category:", error);
    return formErrorState(
      "Unable to create the fee category. Please try again.",
    );
  }
}

export async function updateFeeCategoryAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireFeesManager();

  if (!actor) {
    return formErrorState(FEES_GUEST_READ_ONLY_MESSAGE);
  }

  const parsedId = feeCategoryIdSchema.safeParse(getFormString(formData, "id"));

  if (!parsedId.success) {
    return formErrorState("The selected fee category is invalid.");
  }

  const parsed = parseFeeCategoryForm(formData);

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const { schoolId } = actor;
  const input = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(feeCategories)
        .where(
          and(
            eq(feeCategories.id, parsedId.data),
            eq(feeCategories.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return formErrorState("The fee category no longer exists.");
      }

      const [conflict] = await tx
        .select({ id: feeCategories.id })
        .from(feeCategories)
        .where(
          and(
            eq(feeCategories.schoolId, schoolId),
            eq(feeCategories.name, input.name),
            ne(feeCategories.id, parsedId.data),
          ),
        )
        .limit(1);

      if (conflict) {
        return duplicateCategoryError();
      }

      await tx
        .update(feeCategories)
        .set({
          name: input.name,
          description: input.description,
          isActive: input.isActive,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(feeCategories.id, parsedId.data),
            eq(feeCategories.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "fee_category.updated",
        entityType: "fee_category",
        entityId: parsedId.data,
        metadata: {
          previous: {
            name: existing.name,
            description: existing.description,
            isActive: existing.isActive,
          },
          current: {
            name: input.name,
            description: input.description,
            isActive: input.isActive,
          },
        },
      });

      return formSuccessState("Fee category updated.");
    });

    if (result.status === "success") {
      revalidateFeesPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return duplicateCategoryError();
    }

    console.error("Failed to update fee category:", error);
    return formErrorState(
      "Unable to update the fee category. Please try again.",
    );
  }
}

export async function deleteFeeCategoryAction(
  id: string,
): Promise<AcademicActionResult> {
  const actor = await requireFeesManager();

  if (!actor) {
    return actionError(FEES_GUEST_READ_ONLY_MESSAGE);
  }

  const parsedId = feeCategoryIdSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid fee category.");
  }

  const { schoolId } = actor;

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(feeCategories)
        .where(
          and(
            eq(feeCategories.id, parsedId.data),
            eq(feeCategories.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return actionError("The fee category no longer exists.");
      }

      const [used] = await tx
        .select({ id: feeStructures.id })
        .from(feeStructures)
        .where(
          and(
            eq(feeStructures.schoolId, schoolId),
            eq(feeStructures.categoryId, existing.id),
          ),
        )
        .limit(1);

      if (used) {
        return actionError(
          "This fee category is used by one or more fee structures and cannot be deleted. Deactivate it instead.",
        );
      }

      await tx
        .delete(feeCategories)
        .where(
          and(
            eq(feeCategories.id, existing.id),
            eq(feeCategories.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "fee_category.deleted",
        entityType: "fee_category",
        entityId: existing.id,
        metadata: {
          name: existing.name,
          description: existing.description,
          isActive: existing.isActive,
        },
      });

      return actionSuccess(`Fee category "${existing.name}" was deleted.`);
    });

    if (result.status === "success") {
      revalidateFeesPaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to delete fee category:", error);
    return actionError("Unable to delete the fee category. Please try again.");
  }
}

export async function createFeeStructureAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireFeesManager();

  if (!actor) {
    return formErrorState(FEES_GUEST_READ_ONLY_MESSAGE);
  }

  const parsed = parseFeeStructureForm(formData);

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const { schoolId } = actor;
  const input = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const referenceError = await validateFeeStructureReferences(
        tx,
        schoolId,
        input,
      );

      if (referenceError) {
        return referenceError;
      }

      const [conflict] = await tx
        .select({ id: feeStructures.id })
        .from(feeStructures)
        .where(structureScopeCondition(schoolId, input))
        .limit(1);

      if (conflict) {
        return duplicateStructureError();
      }

      const [created] = await tx
        .insert(feeStructures)
        .values({
          schoolId,
          ...structureAuditValues(input),
        })
        .returning();

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "fee_structure.created",
        entityType: "fee_structure",
        entityId: created.id,
        metadata: structureAuditValues(input),
      });

      return formSuccessState("Fee structure created.");
    });

    if (result.status === "success") {
      revalidateFeesPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return duplicateStructureError();
    }

    console.error("Failed to create fee structure:", error);
    return formErrorState(
      "Unable to create the fee structure. Please try again.",
    );
  }
}

export async function updateFeeStructureAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireFeesManager();

  if (!actor) {
    return formErrorState(FEES_GUEST_READ_ONLY_MESSAGE);
  }

  const parsedId = feeStructureIdSchema.safeParse(
    getFormString(formData, "id"),
  );

  if (!parsedId.success) {
    return formErrorState("The selected fee structure is invalid.");
  }

  const parsed = parseFeeStructureForm(formData);

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const { schoolId } = actor;
  const input = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(feeStructures)
        .where(
          and(
            eq(feeStructures.id, parsedId.data),
            eq(feeStructures.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return formErrorState("The fee structure no longer exists.");
      }

      const referenceError = await validateFeeStructureReferences(
        tx,
        schoolId,
        input,
      );

      if (referenceError) {
        return referenceError;
      }

      const [conflict] = await tx
        .select({ id: feeStructures.id })
        .from(feeStructures)
        .where(structureScopeCondition(schoolId, input, existing.id))
        .limit(1);

      if (conflict) {
        return duplicateStructureError();
      }

      await tx
        .update(feeStructures)
        .set({
          ...structureAuditValues(input),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(feeStructures.id, parsedId.data),
            eq(feeStructures.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "fee_structure.updated",
        entityType: "fee_structure",
        entityId: parsedId.data,
        metadata: {
          previous: {
            categoryId: existing.categoryId,
            academicSessionId: existing.academicSessionId,
            classId: existing.classId,
            name: existing.name,
            amount: existing.amount,
            frequency: existing.frequency,
            dueDate: existing.dueDate,
            isActive: existing.isActive,
          },
          current: structureAuditValues(input),
        },
      });

      return formSuccessState("Fee structure updated.");
    });

    if (result.status === "success") {
      revalidateFeesPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return duplicateStructureError();
    }

    console.error("Failed to update fee structure:", error);
    return formErrorState(
      "Unable to update the fee structure. Please try again.",
    );
  }
}

export async function deleteFeeStructureAction(
  id: string,
): Promise<AcademicActionResult> {
  const actor = await requireFeesManager();

  if (!actor) {
    return actionError(FEES_GUEST_READ_ONLY_MESSAGE);
  }

  const parsedId = feeStructureIdSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid fee structure.");
  }

  const { schoolId } = actor;

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(feeStructures)
        .where(
          and(
            eq(feeStructures.id, parsedId.data),
            eq(feeStructures.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return actionError("The fee structure no longer exists.");
      }

      const [assigned] = await tx
        .select({ id: studentFees.id })
        .from(studentFees)
        .where(
          and(
            eq(studentFees.schoolId, schoolId),
            eq(studentFees.feeStructureId, existing.id),
          ),
        )
        .limit(1);

      if (assigned) {
        return actionError(
          "This fee structure has assigned student fees and cannot be deleted. Deactivate it instead.",
        );
      }

      await tx
        .delete(feeStructures)
        .where(
          and(
            eq(feeStructures.id, existing.id),
            eq(feeStructures.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "fee_structure.deleted",
        entityType: "fee_structure",
        entityId: existing.id,
        metadata: {
          categoryId: existing.categoryId,
          academicSessionId: existing.academicSessionId,
          classId: existing.classId,
          name: existing.name,
          amount: existing.amount,
          frequency: existing.frequency,
          dueDate: existing.dueDate,
          isActive: existing.isActive,
        },
      });

      return actionSuccess(`Fee structure "${existing.name}" was deleted.`);
    });

    if (result.status === "success") {
      revalidateFeesPaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to delete fee structure:", error);
    return actionError("Unable to delete the fee structure. Please try again.");
  }
}
