import "server-only";

import { and, asc, eq, ne } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/lib/db";
import { users, type UserRole } from "@/lib/db/schema";

export type SchoolAccountRow = {
  id: string;
  name: string;
  username: string | null;
  email: string;
  role: Exclude<UserRole, "super_admin">;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export async function getSchoolAccounts(
  schoolId: string,
): Promise<SchoolAccountRow[]> {
  const parsed = z.uuid().safeParse(schoolId);

  if (!parsed.success) {
    return [];
  }

  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      email: users.email,
      role: users.role,
      isActive: users.isActive,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    })
    .from(users)
    .where(
      and(
        eq(users.schoolId, parsed.data),
        ne(users.role, "super_admin"),
      ),
    )
    .orderBy(asc(users.role), asc(users.name));

  return rows.map((row) => ({
    ...row,
    role: row.role as Exclude<UserRole, "super_admin">,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}
