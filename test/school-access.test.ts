import { describe, expect, it } from "vitest";

import { users } from "@/lib/db/schema";
import {
  SCHOOL_ACCESS_ERROR_CODES,
  SchoolAccessError,
  assertSchoolAccess,
  canAccessSchool,
  isValidSchoolUuid,
  resolveScopedSchoolId,
  type SchoolActor,
} from "@/lib/schools/access";
import { createSchoolScope } from "@/lib/schools/scope";

const SCHOOL_A = "00000000-0000-4000-8000-000000000001";
const SCHOOL_B = "00000000-0000-4000-8000-000000000002";

const adminA: SchoolActor = {
  id: "user-a",
  role: "admin",
  schoolId: SCHOOL_A,
};
const teacherA: SchoolActor = {
  id: "user-t",
  role: "teacher",
  schoolId: SCHOOL_A,
};
const superAdmin: SchoolActor = {
  id: "user-super",
  role: "super_admin",
  schoolId: null,
};

describe("school access helpers", () => {
  it("validates school UUIDs", () => {
    expect(isValidSchoolUuid(SCHOOL_A)).toBe(true);
    expect(isValidSchoolUuid("not-a-uuid")).toBe(false);
    expect(isValidSchoolUuid(null)).toBe(false);
  });

  it("keeps non-super-admin users inside their own school", () => {
    expect(canAccessSchool(adminA, SCHOOL_A)).toBe(true);
    expect(canAccessSchool(adminA, SCHOOL_B)).toBe(false);
    expect(canAccessSchool(teacherA, SCHOOL_A)).toBe(true);
    expect(
      canAccessSchool(
        { id: "no-school", role: "student", schoolId: null },
        SCHOOL_A,
      ),
    ).toBe(false);
  });

  it("allows super admin access to any valid school", () => {
    expect(canAccessSchool(superAdmin, SCHOOL_A)).toBe(true);
    expect(canAccessSchool(superAdmin, SCHOOL_B)).toBe(true);
    expect(canAccessSchool(superAdmin, "not-a-uuid")).toBe(false);
  });

  it("resolves the scoped school for non-super-admin users", () => {
    expect(resolveScopedSchoolId(adminA)).toBe(SCHOOL_A);
    expect(
      resolveScopedSchoolId(adminA, {
        requestedSchoolId: SCHOOL_A,
        activeSchoolId: SCHOOL_B,
      }),
    ).toBe(SCHOOL_A);

    expect(() =>
      resolveScopedSchoolId(adminA, { requestedSchoolId: SCHOOL_B }),
    ).toThrowError(SchoolAccessError);
    try {
      resolveScopedSchoolId(adminA, { requestedSchoolId: SCHOOL_B });
    } catch (error) {
      expect(error).toMatchObject({
        code: SCHOOL_ACCESS_ERROR_CODES.CROSS_SCHOOL_ACCESS,
      });
    }

    expect(() =>
      resolveScopedSchoolId({ id: "guest", role: "admin", schoolId: null }),
    ).toThrowError(/not assigned to a school/);
  });

  it("resolves the requested or active school for super admin", () => {
    expect(
      resolveScopedSchoolId(superAdmin, {
        requestedSchoolId: SCHOOL_A,
        activeSchoolId: SCHOOL_B,
      }),
    ).toBe(SCHOOL_A);
    expect(
      resolveScopedSchoolId(superAdmin, { activeSchoolId: SCHOOL_B }),
    ).toBe(SCHOOL_B);

    expect(() => resolveScopedSchoolId(superAdmin)).toThrowError(
      /Select an active school/,
    );
    expect(() =>
      resolveScopedSchoolId(superAdmin, { activeSchoolId: "invalid" }),
    ).toThrowError(/invalid/);
  });

  it("asserts school access for an explicit school id", () => {
    expect(() => assertSchoolAccess(adminA, SCHOOL_A)).not.toThrow();
    expect(() => assertSchoolAccess(superAdmin, SCHOOL_B)).not.toThrow();
    expect(() => assertSchoolAccess(adminA, SCHOOL_B)).toThrowError(
      /another school/,
    );
    expect(() =>
      assertSchoolAccess({ id: "no-school", role: "parent", schoolId: null }, SCHOOL_A),
    ).toThrowError(/not assigned to a school/);
  });
});

describe("school scope helper", () => {
  it("creates scoped query conditions and record guards", () => {
    const scope = createSchoolScope(SCHOOL_A);

    expect(scope.schoolId).toBe(SCHOOL_A);
    expect(scope.isSuperAdmin).toBe(false);
    expect(scope.condition(users.schoolId)).toBeDefined();
    expect(() => scope.assertRecord(SCHOOL_A)).not.toThrow();
    expect(() => scope.assertRecord(SCHOOL_B)).toThrowError(
      /another school/,
    );
    expect(() => scope.assertRecord(null)).toThrowError(/another school/);
  });

  it("forces inserts and updates into the scoped school", () => {
    const scope = createSchoolScope(SCHOOL_A, { isSuperAdmin: true });
    const input = { name: "New record", schoolId: SCHOOL_B };
    const scoped = scope.values(input);

    expect(scoped).toEqual({ name: "New record", schoolId: SCHOOL_A });
    expect(input.schoolId).toBe(SCHOOL_B);
    expect(scope.isSuperAdmin).toBe(true);
  });
});
