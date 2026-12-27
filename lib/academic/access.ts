import "server-only";

import {
  can,
  PermissionDeniedError,
  rolesWithPermission,
} from "@/lib/auth/permissions";
import type { UserRole } from "@/lib/db/schema/auth";
import {
  requireSchoolActionContext,
  toScopedActor,
  type ScopedActor,
} from "@/lib/schools/context";

export const GUEST_READ_ONLY_MESSAGE =
  "Guest preview mode is read-only. Sign in as an administrator to change academic records.";

export const READ_ONLY_NOTICE =
  "You have read-only access to academic records.";

export const ACADEMIC_VIEW_ROLES: readonly UserRole[] =
  rolesWithPermission("academic.view");

export function canManageAcademics(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return can(user, "academic.manage");
}

export async function requireAcademicManager(): Promise<ScopedActor | null> {
  const context = await requireSchoolActionContext();

  if (context.isGuest) {
    return null;
  }

  if (!can(context.user, "academic.manage")) {
    throw new PermissionDeniedError("academic.manage");
  }

  return toScopedActor(context);
}
