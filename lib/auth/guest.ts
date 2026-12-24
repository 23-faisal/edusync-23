import type { UserRole } from "@/lib/db/schema/auth";

export const GUEST_COOKIE_NAME = "edusync_guest";
export const GUEST_ROLE: UserRole = "admin";

export const GUEST_USER = {
  id: "guest-user",
  name: "Guest User",
  email: "guest@edusync23.local",
  role: GUEST_ROLE,
  isGuest: true,
} as const;
