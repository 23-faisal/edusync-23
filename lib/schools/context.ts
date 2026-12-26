import "server-only";

import { and, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  getOptionalUser,
  requireUser,
  type CurrentUser,
} from "@/lib/auth/session";
import { db } from "@/lib/db";
import { schools } from "@/lib/db/schema";
import {
  SCHOOL_ACCESS_ERROR_CODES,
  SchoolAccessError,
  isSuperAdminActor,
  resolveScopedSchoolId,
} from "@/lib/schools/access";
import { ACTIVE_SCHOOL_COOKIE_NAME } from "@/lib/schools/constants";
import { createSchoolScope, type SchoolScope } from "@/lib/schools/scope";

export type ActiveSchool = typeof schools.$inferSelect;

export type SchoolContext = {
  user: CurrentUser;
  schoolId: string;
  school: ActiveSchool;
  isSuperAdmin: boolean;
  scope: SchoolScope;
};

export async function readActiveSchoolCookie(): Promise<string | null> {
  const cookieStore = await cookies();
  const value = cookieStore.get(ACTIVE_SCHOOL_COOKIE_NAME)?.value?.trim();
  return value || null;
}

async function findActiveSchool(schoolId: string): Promise<ActiveSchool | null> {
  const [school] = await db
    .select()
    .from(schools)
    .where(and(eq(schools.id, schoolId), eq(schools.status, "active")))
    .limit(1);

  return school ?? null;
}

function toSchoolContext(
  user: CurrentUser,
  school: ActiveSchool,
): SchoolContext {
  const isSuperAdmin = isSuperAdminActor(user);

  return {
    user,
    schoolId: school.id,
    school,
    isSuperAdmin,
    scope: createSchoolScope(school.id, { isSuperAdmin }),
  };
}

export async function getOptionalSchoolContext(options?: {
  requestedSchoolId?: string | null;
}): Promise<SchoolContext | null> {
  const user = await getOptionalUser();

  if (!user) {
    return null;
  }

  const activeSchoolId =
    user.role === "super_admin" ? await readActiveSchoolCookie() : undefined;

  let schoolId: string;

  try {
    schoolId = resolveScopedSchoolId(user, {
      requestedSchoolId: options?.requestedSchoolId,
      activeSchoolId,
    });
  } catch (error) {
    if (error instanceof SchoolAccessError) {
      return null;
    }

    throw error;
  }

  const school = await findActiveSchool(schoolId);

  if (!school) {
    return null;
  }

  return toSchoolContext(user, school);
}

export async function requireSchoolContext(options?: {
  requestedSchoolId?: string | null;
}): Promise<SchoolContext> {
  const user = await requireUser();
  const activeSchoolId =
    user.role === "super_admin" ? await readActiveSchoolCookie() : undefined;

  let schoolId: string;

  try {
    schoolId = resolveScopedSchoolId(user, {
      requestedSchoolId: options?.requestedSchoolId,
      activeSchoolId,
    });
  } catch (error) {
    if (error instanceof SchoolAccessError) {
      if (
        isSuperAdminActor(user) &&
        (error.code === SCHOOL_ACCESS_ERROR_CODES.ACTIVE_SCHOOL_REQUIRED ||
          error.code === SCHOOL_ACCESS_ERROR_CODES.INVALID_SCHOOL_ID)
      ) {
        redirect("/super-admin");
      }

      redirect("/access-denied");
    }

    throw error;
  }

  const school = await findActiveSchool(schoolId);

  if (!school) {
    if (isSuperAdminActor(user)) {
      redirect("/super-admin");
    }

    redirect("/access-denied");
  }

  return toSchoolContext(user, school);
}

export async function requireSchoolActionContext(options?: {
  requestedSchoolId?: string | null;
}): Promise<SchoolContext> {
  const user = await getOptionalUser();

  if (!user) {
    throw new SchoolAccessError(
      SCHOOL_ACCESS_ERROR_CODES.UNAUTHENTICATED,
      "Sign in to continue.",
    );
  }

  const activeSchoolId =
    user.role === "super_admin" ? await readActiveSchoolCookie() : undefined;
  const schoolId = resolveScopedSchoolId(user, {
    requestedSchoolId: options?.requestedSchoolId,
    activeSchoolId,
  });
  const school = await findActiveSchool(schoolId);

  if (!school) {
    throw new SchoolAccessError(
      SCHOOL_ACCESS_ERROR_CODES.SCHOOL_NOT_FOUND,
      "The active school is unavailable.",
    );
  }

  return toSchoolContext(user, school);
}
