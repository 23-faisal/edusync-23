import type { UserRole } from "@/lib/db/schema/auth";

export const USER_ROLES: readonly UserRole[] = [
  "super_admin",
  "admin",
  "accounts",
  "class_teacher",
  "teacher",
  "student",
  "parent",
];

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: "Super Admin",
  admin: "Administrator",
  accounts: "Accounts",
  class_teacher: "Class Teacher",
  teacher: "Teacher",
  student: "Student",
  parent: "Parent",
};

export function getRoleLabel(role: UserRole): string {
  return ROLE_LABELS[role];
}

export function getUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "?";
  }

  const initials = parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return initials || "?";
}

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && USER_ROLES.includes(value as UserRole);
}
