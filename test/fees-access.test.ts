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
import {
  canManageFees,
  canViewFeeSetup,
  requireFeesManager,
} from "@/lib/fees/access";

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

describe("fee setup action access", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("permits fee mutations only for accounts and super admins", () => {
    expect(canManageFees({ role: "accounts" })).toBe(true);
    expect(canManageFees({ role: "super_admin" })).toBe(true);
    expect(canManageFees({ role: "admin" })).toBe(false);
    expect(canManageFees({ role: "class_teacher" })).toBe(false);
    expect(canManageFees({ role: "teacher" })).toBe(false);
    expect(canManageFees({ role: "student" })).toBe(false);
    expect(canManageFees({ role: "parent" })).toBe(false);
    expect(canManageFees({ role: "accounts", isGuest: true })).toBe(false);
    expect(canManageFees({ role: "admin", isGuest: true })).toBe(false);
  });

  it("shows fee setup read-only to admins and guests, but not learners or teachers", () => {
    expect(canViewFeeSetup({ role: "admin" })).toBe(true);
    expect(canViewFeeSetup({ role: "accounts" })).toBe(true);
    expect(canViewFeeSetup({ role: "super_admin" })).toBe(true);
    expect(canViewFeeSetup({ role: "admin", isGuest: true })).toBe(true);
    expect(canViewFeeSetup({ role: "accounts", isGuest: true })).toBe(true);
    expect(canViewFeeSetup({ role: "class_teacher" })).toBe(false);
    expect(canViewFeeSetup({ role: "teacher" })).toBe(false);
    expect(canViewFeeSetup({ role: "student" })).toBe(false);
    expect(canViewFeeSetup({ role: "parent" })).toBe(false);
  });

  it("returns null for guest preview attempts", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      contextFor("admin", true),
    );

    await expect(requireFeesManager()).resolves.toBeNull();
  });

  it.each([
    "admin",
    "class_teacher",
    "teacher",
    "student",
    "parent",
  ] as const)("throws a permission error for the %s role", async (role) => {
    requireSchoolActionContext.mockResolvedValueOnce(contextFor(role));

    await expect(requireFeesManager()).rejects.toBeInstanceOf(
      PermissionDeniedError,
    );
  });

  it.each(["accounts", "super_admin"] as const)(
    "returns a school-scoped manager for %s",
    async (role) => {
      requireSchoolActionContext.mockResolvedValueOnce(contextFor(role));

      await expect(requireFeesManager()).resolves.toMatchObject({
        role,
        schoolId: SCHOOL_ID,
        scope: { schoolId: SCHOOL_ID },
      });
    },
  );
});
