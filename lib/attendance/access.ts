import "server-only";

import { can, PermissionDeniedError } from "@/lib/auth/permissions";
import type { UserRole } from "@/lib/db/schema/auth";
import {
  requireSchoolActionContext,
  toScopedActor,
  type ActiveSchool,
  type ScopedActor,
} from "@/lib/schools/context";

export const ATTENDANCE_GUEST_READ_ONLY_MESSAGE =
  "Guest preview mode is read-only. Sign in as a class teacher or administrator to mark student attendance.";

export const ATTENDANCE_ROLE_READ_ONLY_MESSAGE =
  "Attendance marking is available to assigned class teachers, administrators, and super admins. Students and parents can view attendance in their portal.";

export function canMarkStudentAttendance(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return can(user, "attendance.student.mark");
}

export function canCorrectStudentAttendance(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return can(user, "attendance.student.correct");
}

export type AttendanceMarkerActor = ScopedActor & {
  school: ActiveSchool;
};

export async function requireStudentAttendanceMarker(): Promise<AttendanceMarkerActor | null> {
  const context = await requireSchoolActionContext();

  if (context.isGuest) {
    return null;
  }

  if (!can(context.user, "attendance.student.mark")) {
    throw new PermissionDeniedError("attendance.student.mark");
  }

  return {
    ...toScopedActor(context),
    school: context.school,
  };
}
