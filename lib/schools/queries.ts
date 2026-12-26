import "server-only";

import { asc, eq } from "drizzle-orm";
import { cookies } from "next/headers";

import { db } from "@/lib/db";
import { schools } from "@/lib/db/schema";
import { ACTIVE_SCHOOL_COOKIE_NAME } from "@/lib/schools/constants";
import type {
  SchoolSwitcherData,
  SchoolSwitcherOption,
} from "@/lib/schools/types";

export async function getActiveSchoolOptions(): Promise<
  SchoolSwitcherOption[]
> {
  return db
    .select({
      id: schools.id,
      code: schools.code,
      name: schools.name,
    })
    .from(schools)
    .where(eq(schools.status, "active"))
    .orderBy(asc(schools.name));
}

export async function getSuperAdminSchoolSwitcherData(): Promise<SchoolSwitcherData> {
  const [schoolsList, cookieStore] = await Promise.all([
    getActiveSchoolOptions(),
    cookies(),
  ]);
  const cookieSchoolId = cookieStore
    .get(ACTIVE_SCHOOL_COOKIE_NAME)
    ?.value?.trim();
  const activeSchoolId =
    cookieSchoolId &&
    schoolsList.some((school) => school.id === cookieSchoolId)
      ? cookieSchoolId
      : null;

  return {
    schools: schoolsList,
    activeSchoolId,
  };
}
