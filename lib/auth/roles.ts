import type { UserRole } from "@/lib/db/schema/auth";

export const USER_ROLES: readonly UserRole[] = [
  "admin",
  "teacher",
  "student",
  "parent",
];

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && USER_ROLES.includes(value as UserRole);
}
