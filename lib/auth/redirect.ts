import type { UserRole } from "@/lib/db/schema/auth";

export const DEFAULT_AUTH_REDIRECT = "/";

const DASHBOARD_PATHS: Record<UserRole, string> = {
  super_admin: "/super-admin",
  admin: "/admin",
  accounts: "/accounts",
  class_teacher: "/teacher",
  teacher: "/teacher",
  student: "/student",
  parent: "/parent",
};

export function getDashboardPathForRole(role: UserRole): string {
  return DASHBOARD_PATHS[role];
}

export function getSafeCallbackPath(
  value: unknown,
  fallback = DEFAULT_AUTH_REDIRECT,
): string {
  if (typeof value !== "string") {
    return fallback;
  }

  const trimmed = value.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\")
  ) {
    return fallback;
  }

  try {
    const url = new URL(trimmed, "http://localhost");
    if (url.origin !== "http://localhost") {
      return fallback;
    }

    const path = `${url.pathname}${url.search}${url.hash}`;
    if (path.startsWith("/sign-in") || path.startsWith("/api/auth")) {
      return fallback;
    }

    return path;
  } catch {
    return fallback;
  }
}
