import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  canManageAcademics,
  requireAcademicManager,
} from "@/lib/academic/access";
import { PermissionDeniedError } from "@/lib/auth/permissions";
import {
  canManageStudents,
  requireStudentManager,
  STUDENT_DIRECTORY_ROLES,
  STUDENT_VIEW_ROLES,
} from "@/lib/students/access";
import {
  canManageTeachers,
  requireTeacherManager,
  TEACHER_VIEW_ROLES,
} from "@/lib/teachers/access";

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

const SCHOOL_ID = "00000000-0000-4000-8000-000000000001";

function contextFor(
  role:
    | "super_admin"
    | "admin"
    | "accounts"
    | "class_teacher"
    | "teacher"
    | "student"
    | "parent",
  isGuest = false,
) {
  return {
    user: {
      id: `${role}-1`,
      role,
      schoolId: role === "super_admin" ? null : SCHOOL_ID,
      isGuest,
    },
    schoolId: SCHOOL_ID,
    isGuest,
    isSuperAdmin: role === "super_admin",
    scope: {
      schoolId: SCHOOL_ID,
      isSuperAdmin: role === "super_admin",
    },
  };
}

describe("school module role access", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("allows only active-school admins and super admins to manage records", () => {
    expect(canManageAcademics({ role: "admin" })).toBe(true);
    expect(canManageAcademics({ role: "super_admin" })).toBe(true);
    expect(canManageAcademics({ role: "admin", isGuest: true })).toBe(false);
    expect(canManageAcademics({ role: "class_teacher" })).toBe(false);
    expect(canManageAcademics({ role: "teacher" })).toBe(false);
    expect(canManageAcademics({ role: "accounts" })).toBe(false);
    expect(canManageAcademics({ role: "student" })).toBe(false);
    expect(canManageAcademics({ role: "parent" })).toBe(false);

    expect(canManageStudents({ role: "admin" })).toBe(true);
    expect(canManageStudents({ role: "admin", isGuest: true })).toBe(false);
    expect(canManageTeachers({ role: "super_admin" })).toBe(true);
    expect(canManageTeachers({ role: "accounts" })).toBe(false);
  });

  it("keeps role views school-scoped and exposes directories to the right roles", () => {
    expect(TEACHER_VIEW_ROLES).toEqual([
      "admin",
      "super_admin",
      "class_teacher",
      "teacher",
    ]);
    expect(STUDENT_VIEW_ROLES).toEqual([
      "admin",
      "super_admin",
      "class_teacher",
      "teacher",
    ]);
    expect(STUDENT_DIRECTORY_ROLES).toContain("accounts");
    expect(STUDENT_DIRECTORY_ROLES).not.toContain("student");
    expect(STUDENT_DIRECTORY_ROLES).not.toContain("parent");
  });

  it.each([
    ["academic", requireAcademicManager],
    ["student", requireStudentManager],
    ["teacher", requireTeacherManager],
  ])(
    "returns a school-scoped actor for %s managers and blocks guests",
    async (_label, requireManager) => {
      requireSchoolActionContext.mockResolvedValueOnce(contextFor("admin"));

      const actor = await requireManager();

      expect(actor).toMatchObject({
        id: "admin-1",
        schoolId: SCHOOL_ID,
      });

      requireSchoolActionContext.mockResolvedValueOnce(
        contextFor("admin", true),
      );

      await expect(requireManager()).resolves.toBeNull();
    },
  );

  it.each([
    ["academic", requireAcademicManager],
    ["student", requireStudentManager],
    ["teacher", requireTeacherManager],
  ])(
    "rejects unauthorized non-guest callers for %s management",
    async (_label, requireManager) => {
      requireSchoolActionContext.mockResolvedValueOnce(contextFor("teacher"));

      await expect(requireManager()).rejects.toBeInstanceOf(
        PermissionDeniedError,
      );
    },
  );

  it("lets super admins manage the active school with that school scope", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      contextFor("super_admin"),
    );

    const actor = await requireAcademicManager();

    expect(actor).toMatchObject({
      id: "super_admin-1",
      schoolId: SCHOOL_ID,
    });
  });
});
