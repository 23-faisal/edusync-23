import "server-only";

import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { getDashboardPathForRole } from "@/lib/auth/redirect";
import type { UserRole } from "@/lib/db/schema/auth";

export async function getCurrentSession() {
  return auth();
}

export async function requireUser() {
  const session = await getCurrentSession();

  if (!session?.user?.id) {
    redirect("/sign-in");
  }

  return session.user;
}

export function isRoleAllowed(
  role: UserRole,
  allowedRoles: UserRole | readonly UserRole[],
): boolean {
  if (Array.isArray(allowedRoles)) {
    return allowedRoles.includes(role);
  }

  return role === allowedRoles;
}

export async function requireRole(
  allowedRoles: UserRole | readonly UserRole[],
  options?: { redirectTo?: string },
) {
  const user = await requireUser();

  if (!isRoleAllowed(user.role, allowedRoles)) {
    redirect(options?.redirectTo ?? getDashboardPathForRole(user.role));
  }

  return user;
}
