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

export {
  ATTENDANCE_STAFF_ROLES,
  isAttendanceStaffRole,
  type AttendanceStaffRole,
} from "./roles";

export const STAFF_ATTENDANCE_GUEST_READ_ONLY_MESSAGE =
  "Guest preview mode is read-only. Sign in as a staff member to mark staff attendance.";

export const STAFF_ATTENDANCE_ROLE_READ_ONLY_MESSAGE =
  "Staff attendance is available to school staff accounts: administrators, accounts users, class teachers, and teachers.";

export const ATTENDANCE_ALERT_GUEST_READ_ONLY_MESSAGE =
  "Guest preview mode is read-only. Sign in as a class teacher or administrator to update absence alerts.";

export const PARENT_CONTACT_GUEST_READ_ONLY_MESSAGE =
  "Guest preview mode is read-only. Sign in as a class teacher or administrator to log parent contact.";

export const PARENT_CONTACT_ROLE_READ_ONLY_MESSAGE =
  "Parent contact follow-up is available to assigned class teachers, administrators, and super admins.";

export function canViewParentContact(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return can(user, "attendance.parent_contact.view");
}

export function canLogParentContact(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return can(user, "attendance.parent_contact.log");
}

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

export function canSelfMarkStaffAttendance(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return can(user, "attendance.staff.self_mark");
}

export function canCorrectStaffAttendance(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return can(user, "attendance.staff.correct");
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

export async function requireStaffSelfAttendanceMarker(): Promise<AttendanceMarkerActor | null> {
  const context = await requireSchoolActionContext();

  if (context.isGuest) {
    return null;
  }

  if (!can(context.user, "attendance.staff.self_mark")) {
    throw new PermissionDeniedError("attendance.staff.self_mark");
  }

  return {
    ...toScopedActor(context),
    school: context.school,
  };
}

export async function requireStaffAttendanceManager(): Promise<AttendanceMarkerActor | null> {
  const context = await requireSchoolActionContext();

  if (context.isGuest) {
    return null;
  }

  if (!can(context.user, "attendance.staff.correct")) {
    throw new PermissionDeniedError("attendance.staff.correct");
  }

  return {
    ...toScopedActor(context),
    school: context.school,
  };
}
