import "server-only";

import { requireRole } from "@/lib/auth/session";
import type { UserRole } from "@/lib/db/schema/auth";

export const STUDENT_GUEST_READ_ONLY_MESSAGE =
  "Guest preview mode is read-only. Sign in as an administrator to change student records.";

export const STUDENT_READ_ONLY_NOTICE =
  "You have read-only access to student records.";

export function canManageStudents(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return user.role === "admin" && !user.isGuest;
}

export async function requireStudentManager() {
  const user = await requireRole("admin");

  if (user.isGuest) {
    return null;
  }

  return user;
}
