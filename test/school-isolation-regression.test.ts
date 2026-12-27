import { getTableColumns } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import {
  can,
  getGuestPreviewPermissions,
  PERMISSION_DEFINITIONS,
  PERMISSIONS,
} from "@/lib/auth/permissions";
import { USER_ROLES } from "@/lib/auth/roles";
import { schools, users, type UserRole } from "@/lib/db/schema";
import {
  SCHOOL_ACCESS_ERROR_CODES,
  assertSchoolAccess,
  canAccessSchool,
  resolveScopedSchoolId,
  type SchoolActor,
} from "@/lib/schools/access";

const SCHOOL_A = "00000000-0000-4000-8000-000000000001";
const SCHOOL_B = "00000000-0000-4000-8000-000000000002";

const nonSuperAdminRoles = USER_ROLES.filter(
  (role): role is Exclude<UserRole, "super_admin"> => role !== "super_admin",
);

function actorFor(role: UserRole, schoolId: string | null): SchoolActor {
  return {
    id: `${role}-user`,
    role,
    schoolId,
  };
}

describe("school isolation regression", () => {
  it("keeps every non-super-admin role inside its own school", () => {
    for (const role of nonSuperAdminRoles) {
      const actor = actorFor(role, SCHOOL_A);

      expect(canAccessSchool(actor, SCHOOL_A), role).toBe(true);
      expect(canAccessSchool(actor, SCHOOL_B), role).toBe(false);
      expect(resolveScopedSchoolId(actor), role).toBe(SCHOOL_A);
      expect(
        resolveScopedSchoolId(actor, {
          requestedSchoolId: SCHOOL_A,
          activeSchoolId: SCHOOL_B,
        }),
        role,
      ).toBe(SCHOOL_A);
      expect(() => assertSchoolAccess(actor, SCHOOL_A), role).not.toThrow();
      expect(() => assertSchoolAccess(actor, SCHOOL_B), role).toThrow(
        /another school/,
      );

      expect(() =>
        resolveScopedSchoolId(actor, { requestedSchoolId: SCHOOL_B }),
      ).toThrowError(
        expect.objectContaining({
          code: SCHOOL_ACCESS_ERROR_CODES.CROSS_SCHOOL_ACCESS,
        }),
      );

      const withoutSchool = actorFor(role, null);
      expect(canAccessSchool(withoutSchool, SCHOOL_A), role).toBe(false);
      expect(() => resolveScopedSchoolId(withoutSchool), role).toThrowError(
        expect.objectContaining({
          code: SCHOOL_ACCESS_ERROR_CODES.SCHOOL_MEMBERSHIP_REQUIRED,
        }),
      );
    }
  });

  it("allows super_admin across valid schools but still rejects invalid identifiers", () => {
    const superAdmin = actorFor("super_admin", null);

    expect(canAccessSchool(superAdmin, SCHOOL_A)).toBe(true);
    expect(canAccessSchool(superAdmin, SCHOOL_B)).toBe(true);
    expect(canAccessSchool(superAdmin, "not-a-school-uuid")).toBe(false);
    expect(
      resolveScopedSchoolId(superAdmin, {
        requestedSchoolId: SCHOOL_B,
        activeSchoolId: SCHOOL_A,
      }),
    ).toBe(SCHOOL_B);
    expect(() => resolveScopedSchoolId(superAdmin)).toThrowError(
      expect.objectContaining({
        code: SCHOOL_ACCESS_ERROR_CODES.ACTIVE_SCHOOL_REQUIRED,
      }),
    );
    expect(() =>
      resolveScopedSchoolId(superAdmin, { activeSchoolId: "not-a-school-uuid" }),
    ).toThrowError(
      expect.objectContaining({
        code: SCHOOL_ACCESS_ERROR_CODES.INVALID_SCHOOL_ID,
      }),
    );
  });

  it("allows the same username in different schools while keeping School IDs globally unique", () => {
    expect(getTableColumns(users)).toHaveProperty("username");

    const usersConfig = getTableConfig(users);
    const usernameIndex = usersConfig.indexes.find(
      (index) => index.config.name === "users_school_username_unique",
    );
    expect(usernameIndex?.config.unique).toBe(true);
    expect(
      usernameIndex?.config.columns.map((column) =>
        column && "name" in column ? column.name : undefined,
      ),
    ).toEqual(["school_id", "username"]);

    const schoolsConfig = getTableConfig(schools);
    const codeIndex = schoolsConfig.indexes.find(
      (index) => index.config.name === "schools_code_unique",
    );
    expect(codeIndex?.config.unique).toBe(true);
    expect(
      codeIndex?.config.columns.map((column) =>
        column && "name" in column ? column.name : undefined,
      ),
    ).toEqual(["code"]);
  });

  it("keeps every guest preview permission read-only and blocks all mutations", () => {
    const guest = { role: "admin" as const, isGuest: true };

    for (const permission of PERMISSIONS) {
      const definition = PERMISSION_DEFINITIONS[permission];
      const expectedForGuest =
        definition.readOnly &&
        (definition.roles as readonly UserRole[]).includes("admin");

      expect(can(guest, permission), permission).toBe(expectedForGuest);

      if (!definition.readOnly) {
        for (const role of USER_ROLES) {
          expect(
            can({ role, isGuest: true }, permission),
            `${role}:${permission}`,
          ).toBe(false);
        }
      }
    }

    const guestPermissions = getGuestPreviewPermissions();
    expect(guestPermissions.length).toBeGreaterThan(0);
    for (const permission of guestPermissions) {
      expect(PERMISSION_DEFINITIONS[permission].readOnly, permission).toBe(true);
    }
    expect(guestPermissions).not.toContain("academic.manage");
    expect(guestPermissions).not.toContain("finance.manage");
    expect(guestPermissions).not.toContain("account.password.change_school_user");
    expect(guestPermissions).not.toContain("platform.schools.view");
  });
});
