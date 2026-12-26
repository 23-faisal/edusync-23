import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import {
  GUEST_COOKIE_NAME,
  GUEST_USER,
} from "@/lib/auth/guest";
import { getDashboardPathForRole } from "@/lib/auth/redirect";
import type { UserRole } from "@/lib/db/schema/auth";

export async function getCurrentSession() {
  return auth();
}

export async function isGuestMode(): Promise<boolean> {
  const cookieStore = await cookies();
  return cookieStore.get(GUEST_COOKIE_NAME)?.value === "1";
}

export async function getOptionalUser() {
  const session = await getCurrentSession();

  if (session?.user?.id) {
    return session.user;
  }

  if (await isGuestMode()) {
    return GUEST_USER;
  }

  return null;
}

export type CurrentUser = NonNullable<
  Awaited<ReturnType<typeof getOptionalUser>>
>;

export async function requireUser() {
  const user = await getOptionalUser();

  if (!user) {
    redirect("/sign-in");
  }

  return user;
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
