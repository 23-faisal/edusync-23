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

export const TEACHER_GUEST_READ_ONLY_MESSAGE =
  "Guest preview mode is read-only. Sign in as an administrator to change teacher records.";

export const TEACHER_READ_ONLY_NOTICE =
  "You have read-only access to teacher records.";

export const TEACHER_VIEW_ROLES: readonly UserRole[] =
  rolesWithPermission("teacher.view");

export const TEACHER_DIRECTORY_ROLES: readonly UserRole[] =
  rolesWithPermission("teacher.view");

export function canManageTeachers(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return can(user, "teacher.manage");
}

export async function requireTeacherManager(): Promise<ScopedActor | null> {
  const context = await requireSchoolActionContext();

  if (context.isGuest) {
    return null;
  }

  if (!can(context.user, "teacher.manage")) {
    throw new PermissionDeniedError("teacher.manage");
  }

  return toScopedActor(context);
}
