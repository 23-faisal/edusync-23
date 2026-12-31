"use server";

import { randomUUID } from "node:crypto";

import { and, eq, inArray, isNull, ne } from "drizzle-orm";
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
  feePayments,
  feeStructures,
  invoices,
  studentFees,
  students,
} from "@/lib/db/schema";
import {
  FEES_GUEST_READ_ONLY_MESSAGE,
  requireFeesManager,
} from "@/lib/fees/access";
import {
  assignStudentFeesSchema,
  feeCategorySchema,
  feeStructureSchema,
  generateStudentFeesSchema,
  updateStudentFeeSchema,
  type FeeStructureInput,
} from "@/lib/fees/validation";

const feeCategoryIdSchema = z.uuid("Invalid fee category.");
const feeStructureIdSchema = z.uuid("Invalid fee structure.");
const studentFeeIdSchema = z.uuid("Invalid student fee.");

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

function revalidateFeesPaths() {
  revalidatePath("/fees");
  revalidatePath("/accounts");
}

function revalidateStudentFeePaths() {
  revalidatePath("/student-fees");
  revalidatePath("/fees");
  revalidatePath("/accounts");
  revalidatePath("/student");
  revalidatePath("/parent");
}

function parseOptionalNumber(value: string): number {
  const trimmed = value.trim();

  if (!trimmed) {
    return 0;
  }

  return Number(trimmed);
}

function getFormStringArray(formData: FormData, key: string): string[] {
  return formData
    .getAll(key)
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.trim())
    .filter(Boolean);
}

function createInvoiceNumber(): string {
  const year = new Date().getFullYear();
  const suffix = randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase();

  return `INV-${year}-${suffix}`;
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

function parseAssignStudentFeesForm(formData: FormData) {
  return assignStudentFeesSchema.safeParse({
    feeStructureId: getFormString(formData, "feeStructureId"),
    studentIds: getFormStringArray(formData, "studentIds"),
    dueDate: getOptionalFormString(formData, "dueDate"),
    discount: parseOptionalNumber(getFormString(formData, "discount")),
  });
}

function parseGenerateStudentFeesForm(formData: FormData) {
  return generateStudentFeesSchema.safeParse({
    academicSessionId: getFormString(formData, "academicSessionId"),
    classId: getOptionalFormString(formData, "classId"),
  });
}

function parseUpdateStudentFeeForm(formData: FormData) {
  return updateStudentFeeSchema.safeParse({
    discount: parseOptionalNumber(getFormString(formData, "discount")),
    dueDate: getOptionalFormString(formData, "dueDate"),
    status: getFormString(formData, "status"),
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

export async function assignStudentFeesAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireFeesManager();

  if (!actor) {
    return formErrorState(FEES_GUEST_READ_ONLY_MESSAGE);
  }

  const parsed = parseAssignStudentFeesForm(formData);

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const { schoolId } = actor;
  const input = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const [structure] = await tx
        .select({
          id: feeStructures.id,
          amount: feeStructures.amount,
          dueDate: feeStructures.dueDate,
          classId: feeStructures.classId,
          isActive: feeStructures.isActive,
          categoryIsActive: feeCategories.isActive,
        })
        .from(feeStructures)
        .innerJoin(
          feeCategories,
          and(
            eq(feeStructures.categoryId, feeCategories.id),
            eq(feeCategories.schoolId, schoolId),
          ),
        )
        .where(
          and(
            eq(feeStructures.id, input.feeStructureId),
            eq(feeStructures.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!structure || !structure.isActive || !structure.categoryIsActive) {
        return formErrorState(
          "The selected fee structure no longer exists or is inactive.",
          {
            feeStructureId:
              "Select an active fee structure from an active fee category in the active school.",
          },
        );
      }

      if (input.discount > structure.amount) {
        return formErrorState(
          "Discount cannot be greater than the fee amount.",
          {
            discount: "Discount cannot exceed the fee amount.",
          },
        );
      }

      const studentRows = await tx
        .select({
          id: students.id,
          classId: students.classId,
          status: students.status,
        })
        .from(students)
        .where(
          and(
            eq(students.schoolId, schoolId),
            inArray(students.id, input.studentIds),
          ),
        );

      const activeStudents = studentRows.filter(
        (student) => student.status === "active",
      );

      if (activeStudents.length !== input.studentIds.length) {
        return formErrorState(
          "One or more selected students no longer exist or are inactive in the active school.",
          {
            studentIds: "Select active students from the active school.",
          },
        );
      }

      if (
        structure.classId &&
        activeStudents.some(
          (student) => student.classId !== structure.classId,
        )
      ) {
        return formErrorState(
          "This fee structure applies only to students in its selected class.",
          {
            studentIds:
              "Only students in the fee structure's class can be assigned.",
          },
        );
      }

      const existingRows = await tx
        .select({ studentId: studentFees.studentId })
        .from(studentFees)
        .where(
          and(
            eq(studentFees.schoolId, schoolId),
            eq(studentFees.feeStructureId, input.feeStructureId),
            inArray(studentFees.studentId, input.studentIds),
          ),
        );

      const existingStudentIds = new Set(
        existingRows.map((row) => row.studentId),
      );
      const missingStudentIds = input.studentIds.filter(
        (studentId) => !existingStudentIds.has(studentId),
      );

      if (missingStudentIds.length === 0) {
        return formErrorState(
          "Selected students already have this fee structure assigned.",
          {
            studentIds: "All selected students already have this fee assigned.",
          },
        );
      }

      const netDue = Math.max(0, structure.amount - input.discount);
      const status: "pending" | "waived" =
        netDue <= 0 ? "waived" : "pending";
      const feeRows = missingStudentIds.map((studentId) => ({
        schoolId,
        studentId,
        feeStructureId: input.feeStructureId,
        amountDue: structure.amount,
        discount: input.discount,
        dueDate: input.dueDate ?? structure.dueDate,
        status,
      }));
      const createdFees = await tx
        .insert(studentFees)
        .values(feeRows)
        .returning();

      await tx.insert(invoices).values(
        createdFees.map((fee) => ({
          schoolId,
          studentFeeId: fee.id,
          invoiceNumber: createInvoiceNumber(),
          amount: Math.max(0, fee.amountDue - fee.discount),
          dueDate: fee.dueDate,
          status: "issued" as const,
        })),
      );

      await tx.insert(auditLogs).values(
        createdFees.map((fee) => ({
          schoolId,
          actorId: actor.id,
          action: "student_fee.assigned",
          entityType: "student_fee",
          entityId: fee.id,
          metadata: {
            studentId: fee.studentId,
            feeStructureId: fee.feeStructureId,
            amountDue: fee.amountDue,
            discount: fee.discount,
            dueDate: fee.dueDate,
            status: fee.status,
          },
        })),
      );

      const createdCount = createdFees.length;
      const skippedCount = input.studentIds.length - createdCount;
      const message =
        skippedCount > 0
          ? `Assigned ${createdCount} student fee ${createdCount === 1 ? "due" : "dues"}; skipped ${skippedCount} existing ${skippedCount === 1 ? "assignment" : "assignments"}.`
          : `Assigned ${createdCount} student fee ${createdCount === 1 ? "due" : "dues"}.`;

      return formSuccessState(message);
    });

    if (result.status === "success") {
      revalidateStudentFeePaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "One or more selected students already have this fee structure assigned.",
        {
          studentIds: "All selected students already have this fee assigned.",
        },
      );
    }

    console.error("Failed to assign student fees:", error);
    return formErrorState(
      "Unable to assign student fees. Please try again.",
    );
  }
}

export async function generateStudentFeesAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireFeesManager();

  if (!actor) {
    return formErrorState(FEES_GUEST_READ_ONLY_MESSAGE);
  }

  const parsed = parseGenerateStudentFeesForm(formData);

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const { schoolId } = actor;
  const input = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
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
            and(
              eq(classes.id, input.classId),
              eq(classes.schoolId, schoolId),
            ),
          )
          .limit(1);

        if (!classRow) {
          return formErrorState("Select a valid class.", {
            classId:
              "The selected class no longer exists in the active school.",
          });
        }

        if (classRow.academicSessionId !== input.academicSessionId) {
          return formErrorState(
            "The selected class does not belong to the selected academic session.",
            {
              classId:
                "Choose a class that belongs to the selected academic session.",
            },
          );
        }
      }

      const structures = await tx
        .select({
          id: feeStructures.id,
          amount: feeStructures.amount,
          dueDate: feeStructures.dueDate,
          classId: feeStructures.classId,
        })
        .from(feeStructures)
        .innerJoin(
          feeCategories,
          and(
            eq(feeStructures.categoryId, feeCategories.id),
            eq(feeCategories.schoolId, schoolId),
          ),
        )
        .where(
          and(
            eq(feeStructures.schoolId, schoolId),
            eq(feeStructures.academicSessionId, input.academicSessionId),
            eq(feeStructures.isActive, true),
            eq(feeCategories.isActive, true),
          ),
        );

      if (structures.length === 0) {
        return formErrorState(
          "No active fee structures exist for the selected academic session.",
          {
            academicSessionId:
              "Create or activate fee structures for this academic session first.",
          },
        );
      }

      const studentRows = await tx
        .select({ id: students.id, classId: students.classId })
        .from(students)
        .where(
          and(
            eq(students.schoolId, schoolId),
            eq(students.status, "active"),
            input.classId
              ? eq(students.classId, input.classId)
              : undefined,
          ),
        );

      if (studentRows.length === 0) {
        return formErrorState(
          input.classId
            ? "No active students were found in the selected class."
            : "No active students were found in the active school.",
          input.classId
            ? { classId: "Select a class with active students." }
            : undefined,
        );
      }

      const pairs: Array<{
        studentId: string;
        structure: (typeof structures)[number];
      }> = [];

      for (const student of studentRows) {
        for (const structure of structures) {
          if (structure.classId === null || structure.classId === student.classId) {
            pairs.push({ studentId: student.id, structure });
          }
        }
      }

      if (pairs.length === 0) {
        return formErrorState(
          "No active fee structures match the selected students. Check class-specific fee structures or select another class.",
        );
      }

      const structureIds = [
        ...new Set(structures.map((structure) => structure.id)),
      ];
      const studentIds = studentRows.map((student) => student.id);

      const existingRows = await tx
        .select({
          studentId: studentFees.studentId,
          feeStructureId: studentFees.feeStructureId,
        })
        .from(studentFees)
        .where(
          and(
            eq(studentFees.schoolId, schoolId),
            inArray(studentFees.studentId, studentIds),
            inArray(studentFees.feeStructureId, structureIds),
          ),
        );

      const existingKeys = new Set(
        existingRows.map(
          (row) => `${row.studentId}:${row.feeStructureId}`,
        ),
      );
      const newPairs = pairs.filter(
        (pair) =>
          !existingKeys.has(`${pair.studentId}:${pair.structure.id}`),
      );

      if (newPairs.length === 0) {
        return formErrorState(
          "All matching students already have the selected fee structures assigned.",
        );
      }

      const createdFees = await tx
        .insert(studentFees)
        .values(
          newPairs.map((pair) => ({
            schoolId,
            studentId: pair.studentId,
            feeStructureId: pair.structure.id,
            amountDue: pair.structure.amount,
            discount: 0,
            dueDate: pair.structure.dueDate,
            status: "pending" as const,
          })),
        )
        .returning();

      await tx.insert(invoices).values(
        createdFees.map((fee) => ({
          schoolId,
          studentFeeId: fee.id,
          invoiceNumber: createInvoiceNumber(),
          amount: fee.amountDue,
          dueDate: fee.dueDate,
          status: "issued" as const,
        })),
      );

      const skippedCount = pairs.length - createdFees.length;
      const createdCount = createdFees.length;

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "student_fee.generated",
        entityType: "student_fee",
        entityId: null,
        metadata: {
          academicSessionId: input.academicSessionId,
          classId: input.classId,
          structureIds,
          createdCount,
          skippedCount,
        },
      });

      const message =
        skippedCount > 0
          ? `Generated ${createdCount} student fee ${createdCount === 1 ? "due" : "dues"} and skipped ${skippedCount} existing ${skippedCount === 1 ? "assignment" : "assignments"}.`
          : `Generated ${createdCount} student fee ${createdCount === 1 ? "due" : "dues"}.`;

      return formSuccessState(message);
    });

    if (result.status === "success") {
      revalidateStudentFeePaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "One or more matching students already have the selected fee structures assigned.",
      );
    }

    console.error("Failed to generate student fees:", error);
    return formErrorState(
      "Unable to generate student fees. Please try again.",
    );
  }
}

export async function updateStudentFeeAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireFeesManager();

  if (!actor) {
    return formErrorState(FEES_GUEST_READ_ONLY_MESSAGE);
  }

  const parsedId = studentFeeIdSchema.safeParse(
    getFormString(formData, "id"),
  );

  if (!parsedId.success) {
    return formErrorState("The selected student fee is invalid.");
  }

  const parsed = parseUpdateStudentFeeForm(formData);

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const { schoolId } = actor;
  const input = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(studentFees)
        .where(
          and(
            eq(studentFees.id, parsedId.data),
            eq(studentFees.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return formErrorState("The student fee no longer exists.");
      }

      const effectiveDiscount =
        input.status === "waived" ? existing.amountDue : input.discount;

      if (effectiveDiscount > existing.amountDue) {
        return formErrorState(
          "Discount cannot be greater than the fee amount.",
          {
            discount: "Discount cannot exceed the fee amount.",
          },
        );
      }

      const [payment] = await tx
        .select({ id: feePayments.id })
        .from(feePayments)
        .where(
          and(
            eq(feePayments.schoolId, schoolId),
            eq(feePayments.studentFeeId, existing.id),
          ),
        )
        .limit(1);

      if (payment) {
        return formErrorState(
          "Student fees with recorded payments cannot be edited.",
        );
      }

      const netDue = Math.max(0, existing.amountDue - effectiveDiscount);
      const status: "pending" | "waived" =
        netDue <= 0 ? "waived" : input.status;

      await tx
        .update(studentFees)
        .set({
          discount: effectiveDiscount,
          dueDate: input.dueDate,
          status,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(studentFees.id, existing.id),
            eq(studentFees.schoolId, schoolId),
          ),
        );

      await tx
        .update(invoices)
        .set({
          amount: netDue,
          dueDate: input.dueDate,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(invoices.studentFeeId, existing.id),
            eq(invoices.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "student_fee.updated",
        entityType: "student_fee",
        entityId: existing.id,
        metadata: {
          previous: {
            discount: existing.discount,
            dueDate: existing.dueDate,
            status: existing.status,
          },
          current: {
            discount: effectiveDiscount,
            dueDate: input.dueDate,
            status,
          },
        },
      });

      return formSuccessState("Student fee updated.");
    });

    if (result.status === "success") {
      revalidateStudentFeePaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to update student fee:", error);
    return formErrorState("Unable to update the student fee. Please try again.");
  }
}

export async function deleteStudentFeeAction(
  id: string,
): Promise<AcademicActionResult> {
  const actor = await requireFeesManager();

  if (!actor) {
    return actionError(FEES_GUEST_READ_ONLY_MESSAGE);
  }

  const parsedId = studentFeeIdSchema.safeParse(id);

  if (!parsedId.success) {
    return actionError("Invalid student fee.");
  }

  const { schoolId } = actor;

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(studentFees)
        .where(
          and(
            eq(studentFees.id, parsedId.data),
            eq(studentFees.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return actionError("The student fee no longer exists.");
      }

      const [payment] = await tx
        .select({ id: feePayments.id })
        .from(feePayments)
        .where(
          and(
            eq(feePayments.schoolId, schoolId),
            eq(feePayments.studentFeeId, existing.id),
          ),
        )
        .limit(1);

      if (payment) {
        return actionError(
          "This student fee has recorded payments and cannot be deleted.",
        );
      }

      await tx
        .delete(studentFees)
        .where(
          and(
            eq(studentFees.id, existing.id),
            eq(studentFees.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "student_fee.deleted",
        entityType: "student_fee",
        entityId: existing.id,
        metadata: {
          studentId: existing.studentId,
          feeStructureId: existing.feeStructureId,
          amountDue: existing.amountDue,
          discount: existing.discount,
          dueDate: existing.dueDate,
          status: existing.status,
        },
      });

      return actionSuccess("Student fee assignment was deleted.");
    });

    if (result.status === "success") {
      revalidateStudentFeePaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to delete student fee:", error);
    return actionError(
      "Unable to delete the student fee. Please try again.",
    );
  }
}
