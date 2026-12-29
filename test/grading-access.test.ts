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
import type { UserRole } from "@/lib/db/schema/auth";
import { canManageGrading, requireGradingManager } from "@/lib/grading/access";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";

function contextFor(role: UserRole, isGuest = false) {
  return {
    user: {
      id: "33333333-3333-4333-8333-333333333333",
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

describe("grading action access", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("permits grading configuration only for admins and super admins", () => {
    expect(canManageGrading({ role: "admin" })).toBe(true);
    expect(canManageGrading({ role: "super_admin" })).toBe(true);
    expect(canManageGrading({ role: "admin", isGuest: true })).toBe(false);
    expect(canManageGrading({ role: "accounts" })).toBe(false);
    expect(canManageGrading({ role: "class_teacher" })).toBe(false);
    expect(canManageGrading({ role: "teacher" })).toBe(false);
    expect(canManageGrading({ role: "student" })).toBe(false);
    expect(canManageGrading({ role: "parent" })).toBe(false);
  });

  it("returns null for guest preview attempts", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      contextFor("admin", true),
    );

    await expect(requireGradingManager()).resolves.toBeNull();
  });

  it.each([
    "accounts",
    "class_teacher",
    "teacher",
    "student",
    "parent",
  ] as const)("throws a permission error for the %s role", async (role) => {
    requireSchoolActionContext.mockResolvedValueOnce(contextFor(role));

    await expect(requireGradingManager()).rejects.toBeInstanceOf(
      PermissionDeniedError,
    );
  });

  it.each(["admin", "super_admin"] as const)(
    "returns a school-scoped manager for %s",
    async (role) => {
      requireSchoolActionContext.mockResolvedValueOnce(contextFor(role));

      await expect(requireGradingManager()).resolves.toMatchObject({
        role,
        schoolId: SCHOOL_ID,
        scope: { schoolId: SCHOOL_ID },
      });
    },
  );
});
