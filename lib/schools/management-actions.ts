"use server";

import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";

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
import { hashPassword } from "@/lib/auth/password";
import { db } from "@/lib/db";
import { auditLogs, schools, users } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { requireSuperAdmin } from "@/lib/schools/guards";
import {
  changeAdminPasswordSchema,
  createSchoolSchema,
  createSchoolUserSchema,
  schoolStatusActionSchema,
  updateSchoolSchema,
} from "@/lib/schools/validation";

function revalidateSuperAdminPaths() {
  revalidatePath("/super-admin", "layout");
}

function parseSchoolDetailsFormData(formData: FormData) {
  return {
    code: getFormString(formData, "code"),
    name: getFormString(formData, "name"),
    contactEmail: getOptionalFormString(formData, "contactEmail"),
    contactPhone: getOptionalFormString(formData, "contactPhone"),
    address: getOptionalFormString(formData, "address"),
    website: getOptionalFormString(formData, "website"),
  };
}

function isReservedPlatformSchoolId(code: string): boolean {
  return code === env.SUPER_ADMIN_SCHOOL_ID;
}

export async function createSchoolAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireSuperAdmin();
  const parsed = createSchoolSchema.safeParse(
    parseSchoolDetailsFormData(formData),
  );

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  if (isReservedPlatformSchoolId(parsed.data.code)) {
    return formErrorState(
      "This School ID is reserved for platform administration.",
      {
        code: "Choose a different School ID.",
      },
    );
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: schools.id })
        .from(schools)
        .where(eq(schools.code, parsed.data.code))
        .limit(1);

      if (existing) {
        return formErrorState("A school with this School ID already exists.", {
          code: "This School ID is already in use.",
        });
      }

      const [created] = await tx
        .insert(schools)
        .values({
          ...parsed.data,
          status: "active",
        })
        .returning();

      await tx.insert(auditLogs).values({
        schoolId: created.id,
        actorId: actor.id,
        action: "school.created",
        entityType: "school",
        entityId: created.id,
        metadata: {
          code: created.code,
          name: created.name,
          status: created.status,
          contactEmail: created.contactEmail,
          contactPhone: created.contactPhone,
          address: created.address,
          website: created.website,
        },
      });

      return formSuccessState(
        `"${created.name}" was created. Add an administrator to let them sign in.`,
      );
    });

    if (result.status === "success") {
      revalidateSuperAdminPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState("A school with this School ID already exists.", {
        code: "This School ID is already in use.",
      });
    }

    console.error("Failed to create school:", error);
    return formErrorState("Unable to create the school. Please try again.");
  }
}

export async function updateSchoolAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireSuperAdmin();
  const parsed = updateSchoolSchema.safeParse({
    id: getFormString(formData, "id"),
    ...parseSchoolDetailsFormData(formData),
  });

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  if (isReservedPlatformSchoolId(parsed.data.code)) {
    return formErrorState(
      "This School ID is reserved for platform administration.",
      {
        code: "Choose a different School ID.",
      },
    );
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(schools)
        .where(eq(schools.id, parsed.data.id))
        .limit(1);

      if (!existing) {
        return formErrorState("The selected school no longer exists.");
      }

      const [codeConflict] = await tx
        .select({ id: schools.id })
        .from(schools)
        .where(
          and(
            eq(schools.code, parsed.data.code),
            ne(schools.id, existing.id),
          ),
        )
        .limit(1);

      if (codeConflict) {
        return formErrorState("A school with this School ID already exists.", {
          code: "This School ID is already in use.",
        });
      }

      const [updated] = await tx
        .update(schools)
        .set({
          code: parsed.data.code,
          name: parsed.data.name,
          contactEmail: parsed.data.contactEmail,
          contactPhone: parsed.data.contactPhone,
          address: parsed.data.address,
          website: parsed.data.website,
          updatedAt: new Date(),
        })
        .where(eq(schools.id, existing.id))
        .returning();

      await tx.insert(auditLogs).values({
        schoolId: existing.id,
        actorId: actor.id,
        action: "school.updated",
        entityType: "school",
        entityId: existing.id,
        metadata: {
          previous: {
            code: existing.code,
            name: existing.name,
            contactEmail: existing.contactEmail,
            contactPhone: existing.contactPhone,
            address: existing.address,
            website: existing.website,
          },
          current: {
            code: updated.code,
            name: updated.name,
            contactEmail: updated.contactEmail,
            contactPhone: updated.contactPhone,
            address: updated.address,
            website: updated.website,
          },
        },
      });

      return formSuccessState(`"${updated.name}" was updated.`);
    });

    if (result.status === "success") {
      revalidateSuperAdminPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState("A school with this School ID already exists.", {
        code: "This School ID is already in use.",
      });
    }

    console.error("Failed to update school:", error);
    return formErrorState("Unable to update the school. Please try again.");
  }
}

export async function updateSchoolStatusAction(
  schoolId: string,
  status: string,
): Promise<AcademicActionResult> {
  const actor = await requireSuperAdmin();
  const parsed = schoolStatusActionSchema.safeParse({ schoolId, status });

  if (!parsed.success) {
    return actionError("Invalid school status update.");
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({
          id: schools.id,
          code: schools.code,
          name: schools.name,
          status: schools.status,
        })
        .from(schools)
        .where(eq(schools.id, parsed.data.schoolId))
        .limit(1);

      if (!existing) {
        return actionError("The school no longer exists.");
      }

      if (existing.status === parsed.data.status) {
        return actionSuccess(`"${existing.name}" is already ${parsed.data.status}.`);
      }

      await tx
        .update(schools)
        .set({
          status: parsed.data.status,
          updatedAt: new Date(),
        })
        .where(eq(schools.id, existing.id));

      await tx.insert(auditLogs).values({
        schoolId: existing.id,
        actorId: actor.id,
        action:
          parsed.data.status === "suspended"
            ? "school.suspended"
            : "school.reactivated",
        entityType: "school",
        entityId: existing.id,
        metadata: {
          code: existing.code,
          name: existing.name,
          previousStatus: existing.status,
          newStatus: parsed.data.status,
        },
      });

      return actionSuccess(
        parsed.data.status === "suspended"
          ? `"${existing.name}" has been suspended. Its users cannot sign in until it is reactivated.`
          : `"${existing.name}" has been reactivated.`,
      );
    });

    if (result.status === "success") {
      revalidateSuperAdminPaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to update school status:", error);
    return actionError("Unable to update the school status. Please try again.");
  }
}

async function createSchoolUserAction(
  role: "admin" | "accounts",
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireSuperAdmin();
  const parsed = createSchoolUserSchema.safeParse({
    schoolId: getFormString(formData, "schoolId"),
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
      const [school] = await tx
        .select({
          id: schools.id,
          code: schools.code,
          name: schools.name,
        })
        .from(schools)
        .where(eq(schools.id, parsed.data.schoolId))
        .limit(1);

      if (!school) {
        return formErrorState("The selected school no longer exists.");
      }

      const [usernameConflict] = await tx
        .select({ id: users.id })
        .from(users)
        .where(
          and(
            eq(users.schoolId, school.id),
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
            eq(users.schoolId, school.id),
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
          schoolId: school.id,
          name: parsed.data.fullName,
          username: parsed.data.username,
          email: parsed.data.email,
          passwordHash,
          role,
          isActive: true,
        })
        .returning({ id: users.id });

      await tx.insert(auditLogs).values({
        schoolId: school.id,
        actorId: actor.id,
        action:
          role === "admin"
            ? "school_admin.onboarded"
            : "school_accounts_user.onboarded",
        entityType: "user",
        entityId: created.id,
        metadata: {
          fullName: parsed.data.fullName,
          username: parsed.data.username,
          email: parsed.data.email,
          role,
          schoolCode: school.code,
        },
      });

      return formSuccessState(
        `${parsed.data.fullName} was added as ${
          role === "admin" ? "an Administrator" : "an Accounts user"
        } for ${school.name}.`,
      );
    });

    if (result.status === "success") {
      revalidateSuperAdminPaths();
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

    console.error("Failed to create school user:", error);
    return formErrorState(
      "Unable to create the school account. Please try again.",
    );
  }
}

export async function createSchoolAdminAction(
  previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  return createSchoolUserAction("admin", previousState, formData);
}

export async function createSchoolAccountsUserAction(
  previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  return createSchoolUserAction("accounts", previousState, formData);
}

export async function changeAdminPasswordAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireSuperAdmin("account.password.change_admin");
  const parsed = changeAdminPasswordSchema.safeParse({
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
          schoolId: users.schoolId,
        })
        .from(users)
        .where(
          and(eq(users.id, parsed.data.userId), eq(users.role, "admin")),
        )
        .limit(1);

      if (!target) {
        return formErrorState("The selected school administrator was not found.");
      }

      if (!target.schoolId) {
        return formErrorState(
          "The selected administrator is not assigned to a school.",
        );
      }

      await tx
        .update(users)
        .set({
          passwordHash,
          updatedAt: new Date(),
        })
        .where(eq(users.id, target.id));

      await tx.insert(auditLogs).values({
        schoolId: target.schoolId,
        actorId: actor.id,
        action: "admin.password_changed",
        entityType: "user",
        entityId: target.id,
        metadata: {
          fullName: target.name,
          username: target.username,
          email: target.email,
          role: "admin",
        },
      });

      return formSuccessState(
        `Password updated for ${target.name}. Share the new password securely with the school administrator.`,
      );
    });

    if (result.status === "success") {
      revalidateSuperAdminPaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to change administrator password:", error);
    return formErrorState(
      "Unable to update the administrator password. Please try again.",
    );
  }
}
