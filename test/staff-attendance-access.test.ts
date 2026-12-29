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
  canCorrectStaffAttendance,
  canSelfMarkStaffAttendance,
  isAttendanceStaffRole,
  requireStaffAttendanceManager,
  requireStaffSelfAttendanceMarker,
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

describe("staff attendance access", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("identifies attendable staff roles", () => {
    expect(isAttendanceStaffRole("admin")).toBe(true);
    expect(isAttendanceStaffRole("accounts")).toBe(true);
    expect(isAttendanceStaffRole("class_teacher")).toBe(true);
    expect(isAttendanceStaffRole("teacher")).toBe(true);
    expect(isAttendanceStaffRole("student")).toBe(false);
    expect(isAttendanceStaffRole("parent")).toBe(false);
    expect(isAttendanceStaffRole("super_admin")).toBe(false);
  });

  it("permits self marking for school staff only", () => {
    expect(canSelfMarkStaffAttendance({ role: "admin" })).toBe(true);
    expect(canSelfMarkStaffAttendance({ role: "accounts" })).toBe(true);
    expect(canSelfMarkStaffAttendance({ role: "class_teacher" })).toBe(true);
    expect(canSelfMarkStaffAttendance({ role: "teacher" })).toBe(true);
    expect(
      canSelfMarkStaffAttendance({ role: "admin", isGuest: true }),
    ).toBe(false);
    expect(canSelfMarkStaffAttendance({ role: "super_admin" })).toBe(false);
    expect(canSelfMarkStaffAttendance({ role: "student" })).toBe(false);
    expect(canSelfMarkStaffAttendance({ role: "parent" })).toBe(false);
  });

  it("permits staff attendance corrections and on-behalf marking only for admins and super admins", () => {
    expect(canCorrectStaffAttendance({ role: "admin" })).toBe(true);
    expect(canCorrectStaffAttendance({ role: "super_admin" })).toBe(true);
    expect(
      canCorrectStaffAttendance({ role: "admin", isGuest: true }),
    ).toBe(false);
    expect(canCorrectStaffAttendance({ role: "accounts" })).toBe(false);
    expect(canCorrectStaffAttendance({ role: "class_teacher" })).toBe(false);
    expect(canCorrectStaffAttendance({ role: "teacher" })).toBe(false);
  });

  it("returns null for guest preview self-marking attempts", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      contextFor("admin", true),
    );
    await expect(requireStaffSelfAttendanceMarker()).resolves.toBeNull();

    requireSchoolActionContext.mockResolvedValueOnce(
      contextFor("admin", true),
    );
    await expect(requireStaffAttendanceManager()).resolves.toBeNull();
  });

  it("rejects roles without staff permissions", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      contextFor("student"),
    );
    await expect(requireStaffSelfAttendanceMarker()).rejects.toBeInstanceOf(
      PermissionDeniedError,
    );

    requireSchoolActionContext.mockResolvedValueOnce(
      contextFor("teacher"),
    );
    await expect(requireStaffAttendanceManager()).rejects.toBeInstanceOf(
      PermissionDeniedError,
    );
  });

  it.each(["admin", "accounts", "class_teacher", "teacher"] as const)(
    "returns a school-scoped self marker for %s",
    async (role) => {
      requireSchoolActionContext.mockResolvedValueOnce(contextFor(role));
      await expect(requireStaffSelfAttendanceMarker()).resolves.toMatchObject({
        id: "actor-1",
        role,
        schoolId: SCHOOL_ID,
        school: { id: SCHOOL_ID, code: "EDUSYNC23" },
      });
    },
  );

  it.each(["admin", "super_admin"] as const)(
    "returns a school-scoped manager for %s",
    async (role) => {
      requireSchoolActionContext.mockResolvedValueOnce(contextFor(role));
      await expect(requireStaffAttendanceManager()).resolves.toMatchObject({
        id: "actor-1",
        role,
        schoolId: SCHOOL_ID,
        school: { id: SCHOOL_ID, code: "EDUSYNC23" },
      });
    },
  );
});
