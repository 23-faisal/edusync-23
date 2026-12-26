import type { DefaultSession } from "next-auth";

import type { UserRole } from "@/lib/db/schema";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: UserRole;
      schoolId: string | null;
      username: string | null;
      isGuest?: boolean;
    } & DefaultSession["user"];
  }

  interface User {
    role: UserRole;
    schoolId?: string | null;
    username?: string | null;
    isGuest?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: UserRole;
    schoolId?: string | null;
    username?: string | null;
  }
}
