import "server-only";

import { requireRole } from "@/lib/auth/session";
import type { UserRole } from "@/lib/db/schema/auth";

export const TEACHER_GUEST_READ_ONLY_MESSAGE =
  "Guest preview mode is read-only. Sign in as an administrator to change teacher records.";

export const TEACHER_READ_ONLY_NOTICE =
  "You have read-only access to teacher records.";

export function canManageTeachers(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return user.role === "admin" && !user.isGuest;
}

export async function requireTeacherManager() {
  const user = await requireRole("admin");

  if (user.isGuest) {
    return null;
  }

  return user;
}
