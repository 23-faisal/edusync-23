import "server-only";

import { redirect } from "next/navigation";

import {
  can,
  PermissionDeniedError,
  type Permission,
} from "@/lib/auth/permissions";
import { getDashboardPathForRole } from "@/lib/auth/redirect";
import { requireUser } from "@/lib/auth/session";

export async function requirePermission(permission: Permission) {
  const user = await requireUser();

  if (!can(user, permission)) {
    redirect(getDashboardPathForRole(user.role));
  }

  return user;
}

export async function requirePermissionOrThrow(permission: Permission) {
  const user = await requireUser();

  if (!can(user, permission)) {
    throw new PermissionDeniedError(permission);
  }

  return user;
}
