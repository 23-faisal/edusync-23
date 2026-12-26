import { z } from "zod";

import type { UserRole } from "@/lib/db/schema/auth";

export type SchoolActor = {
  id: string;
  role: UserRole;
  schoolId: string | null;
  isGuest?: boolean;
};

export const SCHOOL_ACCESS_ERROR_CODES = {
  UNAUTHENTICATED: "UNAUTHENTICATED",
  SCHOOL_MEMBERSHIP_REQUIRED: "SCHOOL_MEMBERSHIP_REQUIRED",
  CROSS_SCHOOL_ACCESS: "CROSS_SCHOOL_ACCESS",
  ACTIVE_SCHOOL_REQUIRED: "ACTIVE_SCHOOL_REQUIRED",
  INVALID_SCHOOL_ID: "INVALID_SCHOOL_ID",
  SCHOOL_NOT_FOUND: "SCHOOL_NOT_FOUND",
} as const;

export type SchoolAccessErrorCode =
  (typeof SCHOOL_ACCESS_ERROR_CODES)[keyof typeof SCHOOL_ACCESS_ERROR_CODES];

export class SchoolAccessError extends Error {
  readonly code: SchoolAccessErrorCode;

  constructor(code: SchoolAccessErrorCode, message: string) {
    super(message);
    this.name = "SchoolAccessError";
    this.code = code;
  }
}

export function isSuperAdminActor(actor: Pick<SchoolActor, "role">): boolean {
  return actor.role === "super_admin";
}

export function isValidSchoolUuid(value: unknown): value is string {
  return typeof value === "string" && z.uuid().safeParse(value).success;
}

export function canAccessSchool(
  actor: SchoolActor,
  schoolId: string,
): boolean {
  if (!isValidSchoolUuid(schoolId)) {
    return false;
  }

  if (isSuperAdminActor(actor)) {
    return true;
  }

  return Boolean(actor.schoolId) && actor.schoolId === schoolId;
}

export function resolveScopedSchoolId(
  actor: SchoolActor,
  options: {
    requestedSchoolId?: string | null;
    activeSchoolId?: string | null;
  } = {},
): string {
  const requestedSchoolId = options.requestedSchoolId?.trim() || undefined;
  const activeSchoolId = options.activeSchoolId?.trim() || undefined;

  if (isSuperAdminActor(actor)) {
    const targetSchoolId = requestedSchoolId ?? activeSchoolId;

    if (!targetSchoolId) {
      throw new SchoolAccessError(
        SCHOOL_ACCESS_ERROR_CODES.ACTIVE_SCHOOL_REQUIRED,
        "Select an active school before continuing.",
      );
    }

    if (!isValidSchoolUuid(targetSchoolId)) {
      throw new SchoolAccessError(
        SCHOOL_ACCESS_ERROR_CODES.INVALID_SCHOOL_ID,
        "The selected school is invalid.",
      );
    }

    return targetSchoolId;
  }

  if (!isValidSchoolUuid(actor.schoolId)) {
    throw new SchoolAccessError(
      SCHOOL_ACCESS_ERROR_CODES.SCHOOL_MEMBERSHIP_REQUIRED,
      "Your account is not assigned to a school.",
    );
  }

  if (requestedSchoolId && requestedSchoolId !== actor.schoolId) {
    throw new SchoolAccessError(
      SCHOOL_ACCESS_ERROR_CODES.CROSS_SCHOOL_ACCESS,
      "You cannot access records belonging to another school.",
    );
  }

  return actor.schoolId;
}

export function assertSchoolAccess(
  actor: SchoolActor,
  schoolId: string,
): void {
  if (!isValidSchoolUuid(schoolId)) {
    throw new SchoolAccessError(
      SCHOOL_ACCESS_ERROR_CODES.INVALID_SCHOOL_ID,
      "The school identifier is invalid.",
    );
  }

  if (isSuperAdminActor(actor)) {
    return;
  }

  if (!isValidSchoolUuid(actor.schoolId)) {
    throw new SchoolAccessError(
      SCHOOL_ACCESS_ERROR_CODES.SCHOOL_MEMBERSHIP_REQUIRED,
      "Your account is not assigned to a school.",
    );
  }

  if (actor.schoolId !== schoolId) {
    throw new SchoolAccessError(
      SCHOOL_ACCESS_ERROR_CODES.CROSS_SCHOOL_ACCESS,
      "You cannot access records belonging to another school.",
    );
  }
}
