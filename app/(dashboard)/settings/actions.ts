"use server";

import { eq } from "drizzle-orm";

import type { ChangePasswordActionState } from "@/lib/auth/action-state";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { requireUser } from "@/lib/auth/session";
import { changePasswordSchema } from "@/lib/auth/validation";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";

export async function changePasswordAction(
  _prevState: ChangePasswordActionState,
  formData: FormData,
): Promise<ChangePasswordActionState> {
  const user = await requireUser();

  if (user.isGuest) {
    return {
      status: "error",
      message: "Sign in with a real account to change your password.",
    };
  }

  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;

    return {
      status: "error",
      message: "Please correct the errors below.",
      fieldErrors: {
        currentPassword: fieldErrors.currentPassword?.[0],
        newPassword: fieldErrors.newPassword?.[0],
        confirmPassword: fieldErrors.confirmPassword?.[0],
      },
    };
  }

  const [account] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  if (!account?.passwordHash) {
    return {
      status: "error",
      message: "Password change is unavailable for this account.",
    };
  }

  const currentPasswordMatches = await verifyPassword(
    parsed.data.currentPassword,
    account.passwordHash,
  );

  if (!currentPasswordMatches) {
    return {
      status: "error",
      fieldErrors: {
        currentPassword: "Current password is incorrect.",
      },
    };
  }

  const passwordHash = await hashPassword(parsed.data.newPassword);

  await db
    .update(users)
    .set({
      passwordHash,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id));

  return {
    status: "success",
    message: "Your password has been updated.",
  };
}
