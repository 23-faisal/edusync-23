import "server-only";

import { can, PermissionDeniedError } from "@/lib/auth/permissions";
import type { UserRole } from "@/lib/db/schema/auth";
import {
  requireSchoolActionContext,
  toScopedActor,
  type ScopedActor,
} from "@/lib/schools/context";

export const FEES_GUEST_READ_ONLY_MESSAGE =
  "Guest preview mode is read-only. Sign in as an Accounts user to manage fee categories and fee structures.";

export const FEES_READ_ONLY_NOTICE =
  "You have read-only access to fee categories and fee structures. Only Accounts users (with Super Admin override) can create, update, or remove them. Administrators can review finance data without changing it.";

export function canManageFees(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return can(user, "finance.manage");
}

export function canViewFeeSetup(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return can(user, "finance.setup.view");
}

export async function requireFeesManager(): Promise<ScopedActor | null> {
  const context = await requireSchoolActionContext();

  if (context.isGuest) {
    return null;
  }

  if (!can(context.user, "finance.manage")) {
    throw new PermissionDeniedError("finance.manage");
  }

  return toScopedActor(context);
}
