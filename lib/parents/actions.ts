"use server";

import { and, eq, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import {
  formErrorState,
  formSuccessState,
  getFormString,
  getOptionalFormString,
  isUniqueViolation,
  validationErrorState,
} from "@/lib/academic/action-utils";
import type { AcademicFormState } from "@/lib/academic/action-state";
import { hashPassword } from "@/lib/auth/password";
import { db } from "@/lib/db";
import { auditLogs, parents, users } from "@/lib/db/schema";
import {
  requireParentManager,
  PARENT_GUEST_READ_ONLY_MESSAGE,
} from "@/lib/parents/access";
import {
  createParentIdentity,
  generateParentLoginSuffix,
} from "@/lib/parents/identity";
import { createParentSchema } from "@/lib/parents/validation";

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
