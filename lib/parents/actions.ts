"use server";

import { and, eq, or } from "drizzle-orm";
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
import type {
  AcademicActionResult,
  AcademicFormState,
} from "@/lib/academic/action-state";
import { hashPassword } from "@/lib/auth/password";
import { db } from "@/lib/db";
import {
  auditLogs,
  parents,
  studentParents,
  students,
  users,
} from "@/lib/db/schema";
import {
  requireParentManager,
  PARENT_GUEST_READ_ONLY_MESSAGE,
} from "@/lib/parents/access";
import {
  createParentIdentity,
  generateParentLoginSuffix,
} from "@/lib/parents/identity";
import {
  createParentSchema,
  linkParentStudentSchema,
  unlinkParentStudentSchema,
} from "@/lib/parents/validation";

const MAX_PARENT_IDENTITY_ATTEMPTS = 5;

function revalidateParentPaths() {
  revalidatePath("/parents");
  revalidatePath("/lists/parents");
  revalidatePath("/admin");
}

export async function createParentAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireParentManager();

  if (!actor) {
    return formErrorState(PARENT_GUEST_READ_ONLY_MESSAGE);
  }

  const parsed = createParentSchema.safeParse({
    fullName: getFormString(formData, "fullName"),
    phone: getOptionalFormString(formData, "phone"),
    occupation: getOptionalFormString(formData, "occupation"),
    address: getOptionalFormString(formData, "address"),
    password: getFormString(formData, "password"),
    confirmPassword: getFormString(formData, "confirmPassword"),
  });

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const passwordHash = await hashPassword(parsed.data.password);

  try {
    const result = await db.transaction(async (tx) => {
      const { schoolId, school } = actor;
      let identity: ReturnType<typeof createParentIdentity> | null = null;

      for (let attempt = 0; attempt < MAX_PARENT_IDENTITY_ATTEMPTS; attempt += 1) {
        const candidate = createParentIdentity(
          parsed.data.fullName,
          school.code,
          generateParentLoginSuffix(),
        );
        const [conflict] = await tx
          .select({ id: users.id })
          .from(users)
          .where(
            and(
              eq(users.schoolId, schoolId),
              or(
                eq(users.username, candidate.username),
                eq(users.email, candidate.email),
              ),
            ),
          )
          .limit(1);

        if (!conflict) {
          identity = candidate;
          break;
        }
      }

      if (!identity) {
        return formErrorState(
          "Unable to generate a unique parent login. Please try again.",
        );
      }

      const [createdUser] = await tx
        .insert(users)
        .values({
          schoolId,
          name: parsed.data.fullName,
          username: identity.username,
          email: identity.email,
          passwordHash,
          role: "parent",
          isActive: true,
        })
        .returning({ id: users.id });

      const [createdParent] = await tx
        .insert(parents)
        .values({
          schoolId,
          userId: createdUser.id,
          phone: parsed.data.phone,
          occupation: parsed.data.occupation,
          address: parsed.data.address,
        })
        .returning({ id: parents.id });

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "parent.created",
        entityType: "parent",
        entityId: createdParent.id,
        metadata: {
          fullName: parsed.data.fullName,
          username: identity.username,
          email: identity.email,
          role: "parent",
          schoolCode: school.code,
        },
      });

      return formSuccessState(
        `${parsed.data.fullName} was added with username ${identity.username}. Share the username and initial password securely.`,
      );
    });

    if (result.status === "success") {
      revalidateParentPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "A parent account with this login already exists. Please try again.",
      );
    }

    console.error("Failed to create parent:", error);
    return formErrorState("Unable to create the parent. Please try again.");
  }
}

export async function linkParentStudentAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireParentManager();

  if (!actor) {
    return formErrorState(PARENT_GUEST_READ_ONLY_MESSAGE);
  }

  const parsed = linkParentStudentSchema.safeParse({
    parentId: getFormString(formData, "parentId"),
    studentId: getFormString(formData, "studentId"),
    relationship: getFormString(formData, "relationship"),
    isPrimary: getFormBoolean(formData, "isPrimary"),
  });

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const { schoolId } = actor;
  const { parentId, studentId, relationship, isPrimary } = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const [existingParent] = await tx
        .select({ id: parents.id, name: users.name })
        .from(parents)
        .innerJoin(
          users,
          and(eq(parents.userId, users.id), eq(users.schoolId, schoolId)),
        )
        .where(and(eq(parents.id, parentId), eq(parents.schoolId, schoolId)))
        .limit(1);

      if (!existingParent) {
        return formErrorState("The selected parent no longer exists.", {
          parentId: "Select a parent in the active school.",
        });
      }

      const [existingStudent] = await tx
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
          and(eq(students.id, studentId), eq(students.schoolId, schoolId)),
        )
        .limit(1);

      if (!existingStudent) {
        return formErrorState("The selected student no longer exists.", {
          studentId: "Select a student in the active school.",
        });
      }

      const [existingLink] = await tx
        .select({
          parentId: studentParents.parentId,
          parentName: users.name,
        })
        .from(studentParents)
        .innerJoin(
          parents,
          and(
            eq(studentParents.parentId, parents.id),
            eq(parents.schoolId, schoolId),
          ),
        )
        .innerJoin(
          users,
          and(eq(parents.userId, users.id), eq(users.schoolId, schoolId)),
        )
        .where(
          and(
            eq(studentParents.schoolId, schoolId),
            eq(studentParents.studentId, studentId),
          ),
        )
        .limit(1);

      if (existingLink) {
        if (existingLink.parentId === parentId) {
          return formErrorState(
            `${existingStudent.name} is already linked to ${existingParent.name}.`,
            {
              studentId: "This student is already linked to this parent.",
            },
          );
        }

        return formErrorState(
          `${existingStudent.name} is already linked to another parent or guardian account. Unlink the existing parent first.`,
          {
            studentId:
              "A student can have exactly one linked parent or guardian account.",
          },
        );
      }

      await tx.insert(studentParents).values({
        schoolId,
        studentId,
        parentId,
        relationship,
        isPrimary,
      });

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "parent.link.created",
        entityType: "parent",
        entityId: parentId,
        metadata: {
          parentId,
          parentName: existingParent.name,
          studentId,
          studentName: existingStudent.name,
          admissionNumber: existingStudent.admissionNumber,
          relationship,
          isPrimary,
        },
      });

      return formSuccessState(
        `${existingStudent.name} was linked to ${existingParent.name}.`,
      );
    });

    if (result.status === "success") {
      revalidateParentPaths();
      revalidatePath(`/students/${studentId}`);
      revalidatePath("/parent");
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "This student already has a linked parent or guardian account.",
        {
          studentId:
            "A student can have exactly one linked parent or guardian account.",
        },
      );
    }

    console.error("Failed to link parent and student:", error);
    return formErrorState(
      "Unable to link the parent and student. Please try again.",
    );
  }
}

export async function unlinkParentStudentAction(
  parentId: string,
  studentId: string,
): Promise<AcademicActionResult> {
  const actor = await requireParentManager();

  if (!actor) {
    return actionError(PARENT_GUEST_READ_ONLY_MESSAGE);
  }

  const parsed = unlinkParentStudentSchema.safeParse({
    parentId,
    studentId,
  });

  if (!parsed.success) {
    return actionError("Invalid parent-student link.");
  }

  const { schoolId } = actor;

  try {
    const result = await db.transaction(async (tx) => {
      const [existingLink] = await tx
        .select({
          parentId: studentParents.parentId,
          studentId: studentParents.studentId,
          relationship: studentParents.relationship,
          isPrimary: studentParents.isPrimary,
        })
        .from(studentParents)
        .where(
          and(
            eq(studentParents.schoolId, schoolId),
            eq(studentParents.parentId, parsed.data.parentId),
            eq(studentParents.studentId, parsed.data.studentId),
          ),
        )
        .limit(1);

      if (!existingLink) {
        return actionError("The parent-student link no longer exists.");
      }

      await tx
        .delete(studentParents)
        .where(
          and(
            eq(studentParents.schoolId, schoolId),
            eq(studentParents.parentId, parsed.data.parentId),
            eq(studentParents.studentId, parsed.data.studentId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "parent.link.removed",
        entityType: "parent",
        entityId: parsed.data.parentId,
        metadata: {
          parentId: parsed.data.parentId,
          studentId: parsed.data.studentId,
          relationship: existingLink.relationship,
          isPrimary: existingLink.isPrimary,
        },
      });

      return actionSuccess("Student unlinked from parent.");
    });

    if (result.status === "success") {
      revalidateParentPaths();
      revalidatePath(`/students/${parsed.data.studentId}`);
      revalidatePath("/parent");
    }

    return result;
  } catch (error) {
    console.error("Failed to unlink parent and student:", error);
    return actionError(
      "Unable to unlink the parent and student. Please try again.",
    );
  }
}
