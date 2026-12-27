"use server";

import type { ChangePasswordActionState } from "@/lib/auth/action-state";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";

export async function changePasswordAction(
  _prevState: ChangePasswordActionState,
  _formData: FormData,
): Promise<ChangePasswordActionState> {
  void _prevState;
  void _formData;
  const user = await requireUser();

  if (user.isGuest) {
    return {
      status: "error",
      message:
        "Guest preview mode is read-only. Sign in with a real account to manage your settings.",
    };
  }

  if (!can(user, "account.password.change_self")) {
    return {
      status: "error",
      message:
        "Self-service password changes are disabled. Contact your school administrator to change your password.",
    };
  }

  return {
    status: "error",
    message:
      "Self-service password changes are disabled. Contact your school administrator to change your password.",
  };
}
