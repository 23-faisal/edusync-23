import "server-only";

import { requireUser } from "@/lib/auth/session";

export const SUPER_ADMIN_ONLY_MESSAGE =
  "Only Super Admin can manage schools and platform records.";

export async function requireSuperAdmin() {
  const user = await requireUser();

  if (user.role !== "super_admin" || user.isGuest) {
    throw new Error(SUPER_ADMIN_ONLY_MESSAGE);
  }

  return user;
}
