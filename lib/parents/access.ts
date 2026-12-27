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
  type ActiveSchool,
  type ScopedActor,
} from "@/lib/schools/context";

export const PARENT_GUEST_READ_ONLY_MESSAGE =
  "Guest preview mode is read-only. Sign in as an administrator to change parent records.";

export const PARENT_READ_ONLY_NOTICE =
  "You have read-only access to parent records in your school.";

export const PARENT_VIEW_ROLES: readonly UserRole[] =
  rolesWithPermission("parent.directory.view");

export function canManageParents(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return can(user, "parent.manage");
}

export type ParentManagerActor = ScopedActor & {
  school: ActiveSchool;
};

export async function requireParentManager(): Promise<ParentManagerActor | null> {
  const context = await requireSchoolActionContext();

  if (context.isGuest) {
    return null;
  }

  if (!can(context.user, "parent.manage")) {
    throw new PermissionDeniedError("parent.manage");
  }

  return {
    ...toScopedActor(context),
    school: context.school,
  };
}
