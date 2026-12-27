import { beforeEach, describe, expect, it, vi } from "vitest";

const requireSchoolActionContext = vi.hoisted(() => vi.fn());

vi.mock("@/lib/schools/context", () => ({
  requireSchoolActionContext,
  toScopedActor: (context: {
    user: Record<string, unknown>;
    schoolId: string;
    scope: unknown;
  }) => ({
    ...context.user,
    schoolId: context.schoolId,
    scope: context.scope,
  }),
}));

import { PermissionDeniedError } from "@/lib/auth/permissions";
import {
  canCorrectStudentAttendance,
  canMarkStudentAttendance,
  requireStudentAttendanceMarker,
} from "@/lib/attendance/access";
import type { UserRole } from "@/lib/db/schema/auth";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";

function contextFor(role: UserRole, isGuest = false) {
  return {
    user: {
      id: "actor-1",
      role,
      schoolId: role === "super_admin" ? null : SCHOOL_ID,
      isGuest,
    },
    schoolId: SCHOOL_ID,
    school: { id: SCHOOL_ID, code: "EDUSYNC23", name: "EduSync 23" },
    isSuperAdmin: role === "super_admin",
    isGuest,
    scope: { schoolId: SCHOOL_ID, isSuperAdmin: role === "super_admin" },
  };
}

describe("attendance action access", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("permits attendance marking only for class teachers and administrators", () => {
    expect(canMarkStudentAttendance({ role: "class_teacher" })).toBe(true);
    expect(canMarkStudentAttendance({ role: "admin" })).toBe(true);
    expect(canMarkStudentAttendance({ role: "super_admin" })).toBe(true);
    expect(canMarkStudentAttendance({ role: "admin", isGuest: true })).toBe(
      false,
    );
    expect(canMarkStudentAttendance({ role: "teacher" })).toBe(false);
    expect(canMarkStudentAttendance({ role: "accounts" })).toBe(false);
    expect(canMarkStudentAttendance({ role: "student" })).toBe(false);
    expect(canMarkStudentAttendance({ role: "parent" })).toBe(false);
  });

  it("permits attendance corrections only for admins and super admins", () => {
    expect(canCorrectStudentAttendance({ role: "admin" })).toBe(true);
    expect(canCorrectStudentAttendance({ role: "super_admin" })).toBe(true);
    expect(canCorrectStudentAttendance({ role: "admin", isGuest: true })).toBe(
      false,
    );
    expect(canCorrectStudentAttendance({ role: "class_teacher" })).toBe(false);
    expect(canCorrectStudentAttendance({ role: "teacher" })).toBe(false);
  });

  it("returns null for guest preview marking attempts", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      contextFor("admin", true),
    );

    await expect(requireStudentAttendanceMarker()).resolves.toBeNull();
  });

  it.each(["teacher", "accounts", "student", "parent"] as const)(
    "throws a permission error for %s role",
    async (role) => {
      requireSchoolActionContext.mockResolvedValueOnce(contextFor(role));

      await expect(requireStudentAttendanceMarker()).rejects.toBeInstanceOf(
        PermissionDeniedError,
      );
    },
  );

  it.each(["class_teacher", "admin", "super_admin"] as const)(
    "returns a school-scoped marker for %s",
    async (role) => {
      requireSchoolActionContext.mockResolvedValueOnce(contextFor(role));

      await expect(requireStudentAttendanceMarker()).resolves.toMatchObject({
        id: "actor-1",
        role,
        schoolId: SCHOOL_ID,
        school: { id: SCHOOL_ID, code: "EDUSYNC23" },
      });
    },
  );
});
