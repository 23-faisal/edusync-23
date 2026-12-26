import { eq, type AnyColumn, type SQL } from "drizzle-orm";

import {
  SCHOOL_ACCESS_ERROR_CODES,
  SchoolAccessError,
} from "@/lib/schools/access";

export type SchoolScope = {
  schoolId: string;
  isSuperAdmin: boolean;
  condition(column: AnyColumn): SQL;
  assertRecord(recordSchoolId: string | null | undefined): void;
  values<T extends object>(values: T): T & { schoolId: string };
};

export function createSchoolScope(
  schoolId: string,
  options: { isSuperAdmin?: boolean } = {},
): SchoolScope {
  return {
    schoolId,
    isSuperAdmin: Boolean(options.isSuperAdmin),
    condition(column) {
      return eq(column, schoolId);
    },
    assertRecord(recordSchoolId) {
      if (!recordSchoolId || recordSchoolId !== schoolId) {
        throw new SchoolAccessError(
          SCHOOL_ACCESS_ERROR_CODES.CROSS_SCHOOL_ACCESS,
          "You cannot access records belonging to another school.",
        );
      }
    },
    values(values) {
      return { ...values, schoolId };
    },
  };
}
