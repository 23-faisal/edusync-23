import type { UserRole } from "@/lib/db/schema/auth";

export const ATTENDANCE_STAFF_ROLES = [
  "admin",
  "accounts",
  "class_teacher",
  "teacher",
] as const satisfies readonly UserRole[];

export type AttendanceStaffRole = (typeof ATTENDANCE_STAFF_ROLES)[number];

export function isAttendanceStaffRole(
  role: UserRole,
): role is AttendanceStaffRole {
  return (ATTENDANCE_STAFF_ROLES as readonly UserRole[]).includes(role);
}
