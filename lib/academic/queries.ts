import "server-only";

import { asc, desc, eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { academicSessions } from "@/lib/db/schema";

export type AcademicSessionRow = typeof academicSessions.$inferSelect;

export async function getAcademicSessions(): Promise<AcademicSessionRow[]> {
  return db
    .select()
    .from(academicSessions)
    .orderBy(desc(academicSessions.isActive), desc(academicSessions.startDate), asc(academicSessions.name));
}

export async function getAcademicSessionById(id: string) {
  const [session] = await db
    .select()
    .from(academicSessions)
    .where(eq(academicSessions.id, id))
    .limit(1);

  return session ?? null;
}
