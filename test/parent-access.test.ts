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
import { requireParentManager } from "@/lib/parents/access";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";

function contextFor(role: "admin" | "teacher" | "super_admin", isGuest = false) {
  return {
    user: {
      id: "actor-1",
      role,
      schoolId: role === "super_admin" ? null : SCHOOL_ID,
      isGuest,
    },
    schoolId: SCHOOL_ID,
    school: { id: SCHOOL_ID, code: "EDUSYNC23" },
    isSuperAdmin: role === "super_admin",
    isGuest,
    scope: { schoolId: SCHOOL_ID, isSuperAdmin: role === "super_admin" },
  };
}

describe("parent action access", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns null for guest preview actions", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(
      contextFor("admin", true),
    );

    await expect(requireParentManager()).resolves.toBeNull();
  });

  it("throws a permission error for teachers", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(contextFor("teacher"));

    await expect(requireParentManager()).rejects.toBeInstanceOf(
      PermissionDeniedError,
    );
  });

  it("returns a school-scoped actor for admins and super admins", async () => {
    requireSchoolActionContext.mockResolvedValueOnce(contextFor("admin"));
    await expect(requireParentManager()).resolves.toMatchObject({
      id: "actor-1",
      role: "admin",
      schoolId: SCHOOL_ID,
    });

    requireSchoolActionContext.mockResolvedValueOnce(
      contextFor("super_admin"),
    );
    await expect(requireParentManager()).resolves.toMatchObject({
      id: "actor-1",
      role: "super_admin",
      schoolId: SCHOOL_ID,
    });
  });
});
