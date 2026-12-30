import "server-only";

import { can, PermissionDeniedError } from "@/lib/auth/permissions";
import type { UserRole } from "@/lib/db/schema/auth";
import {
  requireSchoolActionContext,
  toScopedActor,
  type ScopedActor,
} from "@/lib/schools/context";

export const RESULTS_GUEST_READ_ONLY_MESSAGE =
  "Guest preview mode is read-only. Sign in as an assigned class teacher or administrator to calculate or publish results.";

export const RESULTS_READ_ONLY_NOTICE =
  "You have read-only access to draft results. Only the assigned class teacher for a class section or an administrator can calculate or publish results.";

export const RESULTS_TEACHER_READ_ONLY_NOTICE =
  "Teachers can review draft results for assigned sections, but only the assigned class teacher or an administrator can calculate or publish them.";

export const RESULTS_PUBLISHED_LOCK_NOTICE =
  "Results for this class section are published and locked. Marks and calculated results can no longer be changed.";

export function canPublishResults(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return can(user, "result.publish");
}

export async function requireResultPublisher(): Promise<ScopedActor | null> {
  const context = await requireSchoolActionContext();

  if (context.isGuest) {
    return null;
  }

  if (!can(context.user, "result.publish")) {
    throw new PermissionDeniedError("result.publish");
  }

  return toScopedActor(context);
}
