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

export const STUDENT_GUEST_READ_ONLY_MESSAGE =
  "Guest preview mode is read-only. Sign in as an administrator to change student records.";

export const STUDENT_READ_ONLY_NOTICE =
  "You have read-only access to student records.";

export const STUDENT_VIEW_ROLES: readonly UserRole[] =
  rolesWithPermission("student.view");

export const STUDENT_DIRECTORY_ROLES: readonly UserRole[] =
  rolesWithPermission("student.directory.view");

export function canManageStudents(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return can(user, "student.manage");
}

export async function requireStudentManager(): Promise<ScopedActor | null> {
  const context = await requireSchoolActionContext();

  if (context.isGuest) {
    return null;
  }

  if (!can(context.user, "student.manage")) {
    throw new PermissionDeniedError("student.manage");
  }

  return toScopedActor(context);
}
