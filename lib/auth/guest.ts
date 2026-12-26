import type { UserRole } from "@/lib/db/schema/auth";

export const GUEST_COOKIE_NAME = "edusync_guest";
export const GUEST_ROLE: UserRole = "admin";

export const GUEST_USER = {
  id: "guest-user",
  name: "Guest User",
  email: "guest@edusync23.local",
  username: "guest",
  role: GUEST_ROLE,
  schoolId: null,
  isGuest: true,
} as const;
