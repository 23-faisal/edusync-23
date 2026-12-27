"use server";

import { and, eq } from "drizzle-orm";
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
import type {
  AcademicActionResult,
  AcademicFormState,
} from "@/lib/academic/action-state";
import { hashPassword } from "@/lib/auth/password";
import { db } from "@/lib/db";
import { auditLogs, users } from "@/lib/db/schema";
import { requireSchoolPermissionActionContext } from "@/lib/schools/context";
import {
  changeSchoolUserPasswordSchema,
  createAccountsUserSchema,
  removeAccountsUserSchema,
} from "@/lib/schools/validation";

function revalidateAccountPaths() {
  revalidatePath("/users");
}

export async function createAccountsUserAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const context = await requireSchoolPermissionActionContext(
    "account.accounts_user.manage",
  );

  const parsed = createAccountsUserSchema.safeParse({
    fullName: getFormString(formData, "fullName"),
    username: getFormString(formData, "username"),
    email: getFormString(formData, "email"),
    password: getFormString(formData, "password"),
    confirmPassword: getFormString(formData, "confirmPassword"),
  });

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const passwordHash = await hashPassword(parsed.data.password);

  try {
    const result = await db.transaction(async (tx) => {
      const [usernameConflict] = await tx
        .select({ id: users.id })
        .from(users)
        .where(
          and(
            eq(users.schoolId, context.schoolId),
            eq(users.username, parsed.data.username),
          ),
        )
        .limit(1);

      if (usernameConflict) {
        return formErrorState("This username is already in use at this school.", {
          username: "This username is already in use.",
        });
      }

      const [emailConflict] = await tx
        .select({ id: users.id })
        .from(users)
        .where(
          and(
            eq(users.schoolId, context.schoolId),
            eq(users.email, parsed.data.email),
          ),
        )
        .limit(1);

      if (emailConflict) {
        return formErrorState("This email is already in use at this school.", {
          email: "This email is already in use.",
        });
      }

      const [created] = await tx
        .insert(users)
        .values({
          schoolId: context.schoolId,
          name: parsed.data.fullName,
          username: parsed.data.username,
          email: parsed.data.email,
          passwordHash,
          role: "accounts",
          isActive: true,
        })
        .returning({ id: users.id });

      await tx.insert(auditLogs).values({
        schoolId: context.schoolId,
        actorId: context.user.id,
        action: "accounts_user.created",
        entityType: "user",
        entityId: created.id,
        metadata: {
          fullName: parsed.data.fullName,
          username: parsed.data.username,
          email: parsed.data.email,
          role: "accounts",
          schoolCode: context.school.code,
        },
      });

      return formSuccessState(
        `${parsed.data.fullName} was added as an Accounts user for ${context.school.name}.`,
      );
    });

    if (result.status === "success") {
      revalidateAccountPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "An account with this username or email already exists in this school.",
        {
          username: "This username may already be in use.",
          email: "This email may already be in use.",
        },
      );
    }

    console.error("Failed to create accounts user:", error);
    return formErrorState(
      "Unable to create the accounts user. Please try again.",
    );
  }
}

export async function removeAccountsUserAction(
  userId: string,
): Promise<AcademicActionResult> {
  const context = await requireSchoolPermissionActionContext(
    "account.accounts_user.manage",
  );
  const parsed = removeAccountsUserSchema.safeParse({ userId });

  if (!parsed.success) {
    return actionError("Invalid accounts user.");
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [target] = await tx
        .select({
          id: users.id,
          name: users.name,
          username: users.username,
          email: users.email,
          role: users.role,
        })
        .from(users)
        .where(
          and(
            eq(users.id, parsed.data.userId),
            eq(users.schoolId, context.schoolId),
            eq(users.role, "accounts"),
          ),
        )
        .limit(1);

      if (!target) {
        return actionError(
          "The selected accounts user was not found in this school.",
        );
      }

      await tx
        .delete(users)
        .where(
          and(
            eq(users.id, target.id),
            eq(users.schoolId, context.schoolId),
            eq(users.role, "accounts"),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId: context.schoolId,
        actorId: context.user.id,
        action: "accounts_user.removed",
        entityType: "user",
        entityId: target.id,
        metadata: {
          fullName: target.name,
          username: target.username,
          email: target.email,
          role: "accounts",
          schoolCode: context.school.code,
        },
      });

      return actionSuccess(
        `${target.name} was removed from this school's Accounts users.`,
      );
    });

    if (result.status === "success") {
      revalidateAccountPaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to remove accounts user:", error);
    return actionError(
      "Unable to remove the accounts user. Please try again.",
    );
  }
}

export async function changeSchoolUserPasswordAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const context = await requireSchoolPermissionActionContext(
    "account.password.change_school_user",
  );
  const parsed = changeSchoolUserPasswordSchema.safeParse({
    userId: getFormString(formData, "userId"),
    password: getFormString(formData, "password"),
    confirmPassword: getFormString(formData, "confirmPassword"),
  });

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const passwordHash = await hashPassword(parsed.data.password);

  try {
    const result = await db.transaction(async (tx) => {
      const [target] = await tx
        .select({
          id: users.id,
          name: users.name,
          username: users.username,
          email: users.email,
          role: users.role,
        })
        .from(users)
        .where(
          and(
            eq(users.id, parsed.data.userId),
            eq(users.schoolId, context.schoolId),
          ),
        )
        .limit(1);

      if (!target) {
        return formErrorState(
          "The selected account was not found in this school.",
        );
      }

      if (target.role === "admin" || target.role === "super_admin") {
        return formErrorState(
          "Administrator passwords can only be changed by Super Admin.",
        );
      }

      await tx
        .update(users)
        .set({
          passwordHash,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(users.id, target.id),
            eq(users.schoolId, context.schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId: context.schoolId,
        actorId: context.user.id,
        action: "school_user.password_changed",
        entityType: "user",
        entityId: target.id,
        metadata: {
          fullName: target.name,
          username: target.username,
          email: target.email,
          role: target.role,
          schoolCode: context.school.code,
        },
      });

      return formSuccessState(
        `Password updated for ${target.name}. Share the new password securely.`,
      );
    });

    if (result.status === "success") {
      revalidateAccountPaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to change school user password:", error);
    return formErrorState(
      "Unable to update the account password. Please try again.",
    );
  }
}
