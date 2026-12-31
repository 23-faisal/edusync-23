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
  canRecordPayments,
  canRecordRefunds,
  canViewPayments,
  requirePaymentRecorder,
  requireRefundRecorder,
} from "@/lib/payments/access";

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

describe("payment ledger action access", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("permits payment and refund recording only for accounts and super admins", () => {
    for (const role of ["accounts", "super_admin"] as const) {
      expect(canRecordPayments({ role })).toBe(true);
      expect(canRecordRefunds({ role })).toBe(true);
    }

    for (const role of ["admin", "class_teacher", "teacher"] as const) {
      expect(canRecordPayments({ role })).toBe(false);
      expect(canRecordRefunds({ role })).toBe(false);
    }

    expect(canRecordPayments({ role: "accounts", isGuest: true })).toBe(false);
    expect(canRecordRefunds({ role: "accounts", isGuest: true })).toBe(false);
    expect(canRecordPayments({ role: "admin", isGuest: true })).toBe(false);
  });

  it("shows the payment ledger read-only to admins and guests", () => {
    expect(canViewPayments({ role: "admin" })).toBe(true);
    expect(canViewPayments({ role: "accounts" })).toBe(true);
    expect(canViewPayments({ role: "super_admin" })).toBe(true);
    expect(canViewPayments({ role: "admin", isGuest: true })).toBe(true);
    expect(canViewPayments({ role: "class_teacher" })).toBe(false);
    expect(canViewPayments({ role: "student" })).toBe(false);
    expect(canViewPayments({ role: "parent" })).toBe(false);
  });

  it("returns null for guest preview attempts", async () => {
    requireSchoolActionContext.mockResolvedValue(contextFor("admin", true));

    await expect(requirePaymentRecorder()).resolves.toBeNull();
    await expect(requireRefundRecorder()).resolves.toBeNull();
  });

  it.each([
    "admin",
    "class_teacher",
    "teacher",
    "student",
    "parent",
  ] as const)("throws a permission error for the %s role", async (role) => {
    requireSchoolActionContext.mockResolvedValue(contextFor(role));

    await expect(requirePaymentRecorder()).rejects.toBeInstanceOf(
      PermissionDeniedError,
    );
    await expect(requireRefundRecorder()).rejects.toBeInstanceOf(
      PermissionDeniedError,
    );
  });

  it.each(["accounts", "super_admin"] as const)(
    "returns a school-scoped recorder for %s",
    async (role) => {
      requireSchoolActionContext.mockResolvedValue(contextFor(role));

      await expect(requirePaymentRecorder()).resolves.toMatchObject({
        role,
        schoolId: SCHOOL_ID,
        scope: { schoolId: SCHOOL_ID },
      });
      await expect(requireRefundRecorder()).resolves.toMatchObject({
        role,
        schoolId: SCHOOL_ID,
        scope: { schoolId: SCHOOL_ID },
      });
    },
  );
});
