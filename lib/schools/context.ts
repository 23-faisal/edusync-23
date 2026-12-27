import "server-only";

import { and, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  can,
  PermissionDeniedError,
  type Permission,
} from "@/lib/auth/permissions";
import { getDashboardPathForRole } from "@/lib/auth/redirect";
import {
  getOptionalUser,
  isRoleAllowed,
  requireUser,
  type CurrentUser,
} from "@/lib/auth/session";
import { db } from "@/lib/db";
import { schools, type UserRole } from "@/lib/db/schema";
import { env } from "@/lib/env";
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
  isGuest: boolean;
  scope: SchoolScope;
};

export type ScopedActor = Omit<CurrentUser, "schoolId"> & {
  schoolId: string;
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

async function findGuestPreviewSchool(): Promise<ActiveSchool | null> {
  const [school] = await db
    .select()
    .from(schools)
    .where(
      and(
        eq(schools.code, env.GUEST_PREVIEW_SCHOOL_CODE),
        eq(schools.status, "active"),
      ),
    )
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
    isGuest: Boolean(user.isGuest),
    scope: createSchoolScope(school.id, { isSuperAdmin }),
  };
}

export function toScopedActor(context: SchoolContext): ScopedActor {
  return {
    ...context.user,
    schoolId: context.schoolId,
    scope: context.scope,
  };
}

async function resolveActiveSchoolForUser(
  user: CurrentUser,
  options?: { requestedSchoolId?: string | null },
): Promise<ActiveSchool | null> {
  if (user.isGuest) {
    return findGuestPreviewSchool();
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

  return findActiveSchool(schoolId);
}

export async function getOptionalSchoolContext(options?: {
  requestedSchoolId?: string | null;
}): Promise<SchoolContext | null> {
  const user = await getOptionalUser();

  if (!user) {
    return null;
  }

  const school = await resolveActiveSchoolForUser(user, options);

  if (!school) {
    return null;
  }

  return toSchoolContext(user, school);
}

export async function requireSchoolContext(options?: {
  requestedSchoolId?: string | null;
}): Promise<SchoolContext> {
  const user = await requireUser();

  if (user.isGuest) {
    const previewSchool = await findGuestPreviewSchool();

    if (!previewSchool) {
      redirect("/access-denied");
    }

    return toSchoolContext(user, previewSchool);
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

  if (user.isGuest) {
    const previewSchool = await findGuestPreviewSchool();

    if (!previewSchool) {
      throw new SchoolAccessError(
        SCHOOL_ACCESS_ERROR_CODES.SCHOOL_NOT_FOUND,
        "The active school is unavailable.",
      );
    }

    return toSchoolContext(user, previewSchool);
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

export async function requireSchoolRoleContext(
  allowedRoles: UserRole | readonly UserRole[],
  options?: { requestedSchoolId?: string | null },
): Promise<SchoolContext> {
  const context = await requireSchoolContext(options);

  if (!isRoleAllowed(context.user.role, allowedRoles)) {
    redirect(getDashboardPathForRole(context.user.role));
  }

  return context;
}

export async function requireSchoolPermissionContext(
  permission: Permission,
  options?: { requestedSchoolId?: string | null },
): Promise<SchoolContext> {
  const context = await requireSchoolContext(options);

  if (!can(context.user, permission)) {
    redirect(getDashboardPathForRole(context.user.role));
  }

  return context;
}

export async function requireSchoolPermissionActionContext(
  permission: Permission,
  options?: { requestedSchoolId?: string | null },
): Promise<SchoolContext> {
  const context = await requireSchoolActionContext(options);

  if (!can(context.user, permission)) {
    throw new PermissionDeniedError(permission);
  }

  return context;
}
