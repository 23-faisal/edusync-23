import "server-only";

import { requireRole } from "@/lib/auth/session";
import type { UserRole } from "@/lib/db/schema/auth";

export const GUEST_READ_ONLY_MESSAGE =
  "Guest preview mode is read-only. Sign in as an administrator to change academic records.";

export const READ_ONLY_NOTICE =
  "You have read-only access to academic records.";

export function canManageAcademics(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return user.role === "admin" && !user.isGuest;
}

export async function requireAcademicManager() {
  const user = await requireRole("admin");

  if (user.isGuest) {
    return null;
  }

  return user;
}
