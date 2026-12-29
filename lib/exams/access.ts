import "server-only";

import { can, PermissionDeniedError } from "@/lib/auth/permissions";
import type { UserRole } from "@/lib/db/schema/auth";
import {
  requireSchoolActionContext,
  toScopedActor,
  type ScopedActor,
} from "@/lib/schools/context";

export const EXAM_GUEST_READ_ONLY_MESSAGE =
  "Guest preview mode is read-only. Sign in as an administrator to change examinations.";

export const EXAM_READ_ONLY_NOTICE =
  "You have read-only access to examinations. Administrators can create, update, schedule, and remove examinations.";

export function canManageExams(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return can(user, "exam.manage");
}

export async function requireExamManager(): Promise<ScopedActor | null> {
  const context = await requireSchoolActionContext();

  if (context.isGuest) {
    return null;
  }

  if (!can(context.user, "exam.manage")) {
    throw new PermissionDeniedError("exam.manage");
  }

  return toScopedActor(context);
}
