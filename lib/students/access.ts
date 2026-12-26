import "server-only";

import { requireRole } from "@/lib/auth/session";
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

export const STUDENT_VIEW_ROLES: readonly UserRole[] = [
  "admin",
  "super_admin",
  "class_teacher",
  "teacher",
];

export const STUDENT_DIRECTORY_ROLES: readonly UserRole[] = [
  ...STUDENT_VIEW_ROLES,
  "accounts",
];

export function canManageStudents(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return (
    (user.role === "admin" || user.role === "super_admin") &&
    !user.isGuest
  );
}

export async function requireStudentManager(): Promise<ScopedActor | null> {
  await requireRole(["admin", "super_admin"]);
  const context = await requireSchoolActionContext();

  if (context.isGuest) {
    return null;
  }

  return toScopedActor(context);
}
