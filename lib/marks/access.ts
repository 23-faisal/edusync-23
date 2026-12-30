import "server-only";

import { can, PermissionDeniedError } from "@/lib/auth/permissions";
import type { UserRole } from "@/lib/db/schema/auth";
import {
  requireSchoolActionContext,
  toScopedActor,
  type ScopedActor,
} from "@/lib/schools/context";

export const MARKS_GUEST_READ_ONLY_MESSAGE =
  "Guest preview mode is read-only. Sign in as a teacher or administrator to enter marks.";

export const MARKS_READ_ONLY_NOTICE =
  "You have read-only access to this marks sheet. Sign in as an assigned teacher or administrator to enter marks.";

export const MARKS_PUBLISHED_LOCK_NOTICE =
  "This examination is published, so its marks are locked and cannot be changed.";

export const MARKS_RESULTS_PUBLISHED_LOCK_NOTICE =
  "Results for this class section are published, so marks are locked and cannot be changed.";

export function canEnterMarks(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return can(user, "result.marks.enter");
}

export async function requireMarksEntryActor(): Promise<ScopedActor | null> {
  const context = await requireSchoolActionContext();

  if (context.isGuest) {
    return null;
  }

  if (!can(context.user, "result.marks.enter")) {
    throw new PermissionDeniedError("result.marks.enter");
  }

  return toScopedActor(context);
}
