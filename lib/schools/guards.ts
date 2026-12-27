import "server-only";

import { can, type Permission } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";

export const SUPER_ADMIN_ONLY_MESSAGE =
  "Only Super Admin can manage schools and platform records.";

export async function requireSuperAdmin(
  permission: Permission = "platform.schools.manage",
) {
  const user = await requireUser();

  if (user.role !== "super_admin" || !can(user, permission)) {
    throw new Error(SUPER_ADMIN_ONLY_MESSAGE);
  }

  return user;
}
