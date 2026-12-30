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
import { canEnterMarks, requireMarksEntryActor } from "@/lib/marks/access";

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

describe("marks entry access", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("permits marks entry for assigned staff and admins only", () => {
    expect(canEnterMarks({ role: "admin" })).toBe(true);
    expect(canEnterMarks({ role: "super_admin" })).toBe(true);
    expect(canEnterMarks({ role: "class_teacher" })).toBe(true);
    expect(canEnterMarks({ role: "teacher" })).toBe(true);
    expect(canEnterMarks({ role: "accounts" })).toBe(false);
    expect(canEnterMarks({ role: "student" })).toBe(false);
    expect(canEnterMarks({ role: "parent" })).toBe(false);
    expect(canEnterMarks({ role: "admin", isGuest: true })).toBe(false);
    expect(canEnterMarks({ role: "teacher", isGuest: true })).toBe(false);
  });

  it("returns null for guest preview attempts", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      contextFor("admin", true),
    );

    await expect(requireMarksEntryActor()).resolves.toBeNull();
  });

  it.each(["accounts", "student", "parent"] as const)(
    "throws a permission error for the %s role",
    async (role) => {
      requireSchoolActionContext.mockResolvedValueOnce(contextFor(role));

      await expect(requireMarksEntryActor()).rejects.toBeInstanceOf(
        PermissionDeniedError,
      );
    },
  );

  it.each([
    "admin",
    "super_admin",
    "class_teacher",
    "teacher",
  ] as const)("returns a school-scoped actor for %s", async (role) => {
    requireSchoolActionContext.mockResolvedValueOnce(contextFor(role));

    await expect(requireMarksEntryActor()).resolves.toMatchObject({
      role,
      schoolId: SCHOOL_ID,
      scope: { schoolId: SCHOOL_ID },
    });
  });
});
