import "server-only";

import { can, PermissionDeniedError } from "@/lib/auth/permissions";
import type { UserRole } from "@/lib/db/schema/auth";
import {
  requireSchoolActionContext,
  toScopedActor,
  type ScopedActor,
} from "@/lib/schools/context";

export const GRADING_GUEST_READ_ONLY_MESSAGE =
  "Guest preview mode is read-only. Sign in as an administrator to change grading scales.";

export const GRADING_READ_ONLY_NOTICE =
  "You have read-only access to grading scales. Administrators can create, update, activate, and remove grading scales and grade bands.";

export function canManageGrading(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return can(user, "grading.manage");
}

export async function requireGradingManager(): Promise<ScopedActor | null> {
  const context = await requireSchoolActionContext();

  if (context.isGuest) {
    return null;
  }

  if (!can(context.user, "grading.manage")) {
    throw new PermissionDeniedError("grading.manage");
  }

  return toScopedActor(context);
}
