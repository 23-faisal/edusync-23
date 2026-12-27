import "server-only";

import { and, eq, isNull, ne } from "drizzle-orm";

import { verifyPassword } from "@/lib/auth/password";
import { isPlatformSchoolId } from "@/lib/auth/school-id";
import { signInSchema } from "@/lib/auth/validation";
import { db } from "@/lib/db";
import { schools, users, type UserRole } from "@/lib/db/schema";
import { env } from "@/lib/env";

export type AuthorizedUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: UserRole;
  schoolId: string | null;
  username: string | null;
};

/**
 * Authenticate School ID + username + password credentials.
 *
 * School-scoped usernames resolve strictly inside the active school selected
 * by the globally unique School ID. The reserved platform School ID resolves
 * only global `super_admin` accounts with no school membership.
 */
export async function authorizeCredentials(
  credentials: unknown,
): Promise<AuthorizedUser | null> {
  const parsed = signInSchema.safeParse(credentials);

  if (!parsed.success) {
    return null;
  }

  const { schoolId, username, password } = parsed.data;
  const isPlatform = isPlatformSchoolId(
    schoolId,
    env.SUPER_ADMIN_SCHOOL_ID,
  );

  let user: typeof users.$inferSelect | undefined;

  if (isPlatform) {
    [user] = await db
      .select()
      .from(users)
      .where(
        and(
          isNull(users.schoolId),
          eq(users.username, username),
          eq(users.role, "super_admin"),
        ),
      )
      .limit(1);
  } else {
    const [school] = await db
      .select({ id: schools.id })
      .from(schools)
      .where(and(eq(schools.code, schoolId), eq(schools.status, "active")))
      .limit(1);

    if (!school) {
      return null;
    }

    [user] = await db
      .select()
      .from(users)
      .where(
        and(
          eq(users.schoolId, school.id),
          eq(users.username, username),
          ne(users.role, "super_admin"),
        ),
      )
      .limit(1);
  }

  if (!user || !user.isActive || !user.passwordHash) {
    return null;
  }

  const passwordMatches = await verifyPassword(password, user.passwordHash);

  if (!passwordMatches) {
    return null;
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image,
    role: user.role,
    schoolId: user.schoolId,
    username: user.username,
  };
}
