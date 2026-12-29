import { describe, expect, it } from "vitest";

import {
  can,
  PERMISSION_DEFINITIONS,
  rolesWithPermission,
  type Permission,
} from "@/lib/auth/permissions";
import { USER_ROLES } from "@/lib/auth/roles";
import type { UserRole } from "@/lib/db/schema/auth";
import {
  SCHOOL_ACCESS_ERROR_CODES,
  canAccessSchool,
  resolveScopedSchoolId,
  type SchoolActor,
} from "@/lib/schools/access";

const SCHOOL_A = "11111111-1111-4111-8111-111111111111";
const SCHOOL_B = "22222222-2222-4222-8222-222222222222";

type AttendancePermission = Extract<Permission, `attendance.${string}`>;

const EXPECTED_ATTENDANCE_ROLES: Record<
  AttendancePermission,
  readonly UserRole[]
> = {
  "attendance.view": USER_ROLES,
  "attendance.student.mark": ["class_teacher", "admin", "super_admin"],
  "attendance.student.correct": ["admin", "super_admin"],
  "attendance.staff.self_mark": [
    "admin",
    "accounts",
    "class_teacher",
    "teacher",
  ],
  "attendance.staff.correct": ["admin", "super_admin"],
  "attendance.report.view": [
    "admin",
    "super_admin",
    "accounts",
    "class_teacher",
    "teacher",
  ],
  "attendance.absence_alert.view": [
    "class_teacher",
    "admin",
    "super_admin",
  ],
  "attendance.parent_contact.view": [
    "class_teacher",
    "admin",
    "super_admin",
  ],
  "attendance.parent_contact.log": [
    "class_teacher",
    "admin",
    "super_admin",
  ],
};

const ATTENDANCE_WRITE_PERMISSIONS = [
  "attendance.student.mark",
  "attendance.student.correct",
  "attendance.staff.self_mark",
  "attendance.staff.correct",
  "attendance.parent_contact.log",
] as const satisfies readonly Permission[];

describe("attendance permission matrix", () => {
  it.each(Object.entries(EXPECTED_ATTENDANCE_ROLES))(
    "grants %s to exactly the intended roles",
    (permission, expectedRoles) => {
      const role = permission as keyof typeof EXPECTED_ATTENDANCE_ROLES;

      for (const roleName of USER_ROLES) {
        expect(
          can({ role: roleName }, role),
          `${roleName}:${role}`,
        ).toBe(expectedRoles.includes(roleName));
      }

      expect([...rolesWithPermission(role)].sort()).toEqual(
        [...expectedRoles].sort(),
      );
    },
  );

  it("disables every attendance write for guest preview mode", () => {
    for (const permission of ATTENDANCE_WRITE_PERMISSIONS) {
      expect(PERMISSION_DEFINITIONS[permission].readOnly, permission).toBe(
        false,
      );

      for (const roleName of USER_ROLES) {
        expect(
          can({ role: roleName, isGuest: true }, permission),
          `${roleName}:${permission}`,
        ).toBe(false);
      }
    }

    expect(can({ role: "admin", isGuest: true }, "attendance.view")).toBe(true);
    expect(
      can({ role: "admin", isGuest: true }, "attendance.report.view"),
    ).toBe(true);
    expect(
      can({ role: "admin", isGuest: true }, "attendance.parent_contact.view"),
    ).toBe(true);
  });

  it("keeps student and parent attendance permissions read-only", () => {
    for (const roleName of ["student", "parent"] as const) {
      expect(can({ role: roleName }, "attendance.view")).toBe(true);
      expect(can({ role: roleName }, "attendance.report.view")).toBe(false);
      expect(
        can({ role: roleName }, "attendance.absence_alert.view"),
      ).toBe(false);
      expect(
        can({ role: roleName }, "attendance.parent_contact.view"),
      ).toBe(false);

      for (const permission of ATTENDANCE_WRITE_PERMISSIONS) {
        expect(can({ role: roleName }, permission), permission).toBe(false);
      }
    }
  });
});

describe("attendance cross-school denial", () => {
  const schoolRoles = USER_ROLES.filter(
    (role): role is Exclude<UserRole, "super_admin"> => role !== "super_admin",
  );

  function actorFor(role: UserRole, schoolId: string | null): SchoolActor {
    return {
      id: `${role}-user`,
      role,
      schoolId,
    };
  }

  it("keeps every school-scoped attendance role inside its own school", () => {
    for (const role of schoolRoles) {
      const actor = actorFor(role, SCHOOL_A);

      expect(canAccessSchool(actor, SCHOOL_A), role).toBe(true);
      expect(canAccessSchool(actor, SCHOOL_B), role).toBe(false);
      expect(resolveScopedSchoolId(actor), role).toBe(SCHOOL_A);
      expect(
        resolveScopedSchoolId(actor, {
          activeSchoolId: SCHOOL_B,
          requestedSchoolId: SCHOOL_A,
        }),
        role,
      ).toBe(SCHOOL_A);

      expect(() =>
        resolveScopedSchoolId(actor, { requestedSchoolId: SCHOOL_B }),
      ).toThrowError(
        expect.objectContaining({
          code: SCHOOL_ACCESS_ERROR_CODES.CROSS_SCHOOL_ACCESS,
        }),
      );
    }
  });

  it("lets super admin switch schools explicitly with an active school", () => {
    const superAdmin = actorFor("super_admin", null);

    expect(canAccessSchool(superAdmin, SCHOOL_A)).toBe(true);
    expect(canAccessSchool(superAdmin, SCHOOL_B)).toBe(true);
    expect(
      resolveScopedSchoolId(superAdmin, { activeSchoolId: SCHOOL_B }),
    ).toBe(SCHOOL_B);
    expect(() => resolveScopedSchoolId(superAdmin)).toThrowError(
      expect.objectContaining({
        code: SCHOOL_ACCESS_ERROR_CODES.ACTIVE_SCHOOL_REQUIRED,
      }),
    );
  });
});
