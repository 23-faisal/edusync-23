import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/session", () => ({
  requireRole: vi.fn(),
}));

import { getFieldErrors } from "@/lib/academic/action-utils";
import { can } from "@/lib/auth/permissions";
import {
  canManageParents,
  PARENT_GUEST_READ_ONLY_MESSAGE,
  PARENT_READ_ONLY_NOTICE,
  PARENT_VIEW_ROLES,
} from "@/lib/parents/access";
import { createParentSchema } from "@/lib/parents/validation";

const validParent = {
  fullName: "  Amina Khan  ",
  phone: " +92 300 1234567 ",
  occupation: " Engineer ",
  address: " 12 School Street ",
  password: "Parent123",
  confirmPassword: "Parent123",
};

describe("parent validation", () => {
  it("accepts and normalizes a valid parent profile", () => {
    const parsed = createParentSchema.safeParse(validParent);

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toMatchObject({
        fullName: "Amina Khan",
        phone: "+92 300 1234567",
        occupation: "Engineer",
        address: "12 School Street",
      });
    }
  });

  it("allows optional profile fields to be empty", () => {
    const parsed = createParentSchema.safeParse({
      ...validParent,
      phone: null,
      occupation: null,
      address: null,
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects weak or mismatched passwords with field errors", () => {
    const mismatch = createParentSchema.safeParse({
      ...validParent,
      password: "Parent123",
      confirmPassword: "Parent456",
    });

    expect(mismatch.success).toBe(false);
    if (!mismatch.success) {
      expect(getFieldErrors(mismatch.error)).toMatchObject({
        confirmPassword: "Passwords do not match.",
      });
    }

    const weak = createParentSchema.safeParse({
      ...validParent,
      password: "short",
      confirmPassword: "short",
    });

    expect(weak.success).toBe(false);
    if (!weak.success) {
      expect(getFieldErrors(weak.error).password).toBeTruthy();
    }
  });

  it("rejects invalid or oversized profile fields", () => {
    const parsed = createParentSchema.safeParse({
      ...validParent,
      fullName: "A",
      phone: "1".repeat(31),
      occupation: "x".repeat(121),
      address: "x".repeat(301),
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const errors = getFieldErrors(parsed.error);
      expect(errors.fullName).toBeTruthy();
      expect(errors.phone).toBeTruthy();
      expect(errors.occupation).toBeTruthy();
      expect(errors.address).toBeTruthy();
    }
  });
});

describe("parent access helpers", () => {
  it("allows only signed-in administrators to manage parents", () => {
    expect(canManageParents({ role: "admin" })).toBe(true);
    expect(canManageParents({ role: "super_admin" })).toBe(true);
    expect(canManageParents({ role: "admin", isGuest: true })).toBe(false);
    expect(canManageParents({ role: "teacher" })).toBe(false);
    expect(canManageParents({ role: "class_teacher" })).toBe(false);
    expect(canManageParents({ role: "accounts" })).toBe(false);
    expect(canManageParents({ role: "student" })).toBe(false);
    expect(canManageParents({ role: "parent" })).toBe(false);
  });

  it("lets teachers view all parents in their school without management rights", () => {
    for (const role of ["admin", "super_admin", "class_teacher", "teacher"] as const) {
      expect(can({ role }, "parent.directory.view"), role).toBe(true);
      expect(PARENT_VIEW_ROLES, role).toContain(role);
    }

    expect(can({ role: "teacher" }, "parent.manage")).toBe(false);
    expect(can({ role: "class_teacher" }, "parent.manage")).toBe(false);
    expect(can({ role: "parent" }, "parent.directory.view")).toBe(false);
    expect(PARENT_VIEW_ROLES).not.toContain("accounts");
    expect(PARENT_VIEW_ROLES).not.toContain("parent");
    expect(PARENT_VIEW_ROLES).not.toContain("student");
  });

  it("provides distinct guest and read-only notices", () => {
    expect(PARENT_GUEST_READ_ONLY_MESSAGE).toContain("Guest preview mode");
    expect(PARENT_READ_ONLY_NOTICE).toContain("read-only");
  });
});
