import { beforeEach, describe, expect, it, vi } from "vitest";

const requireUser = vi.hoisted(() => vi.fn());
const dbTransaction = vi.hoisted(() => vi.fn());
const hashPassword = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/session", () => ({
  requireUser,
}));

vi.mock("@/lib/db", () => ({
  db: { transaction: dbTransaction },
}));

vi.mock("@/lib/auth/password", () => ({
  hashPassword,
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

import { changePasswordAction } from "@/app/(dashboard)/settings/actions";
import { INITIAL_ACADEMIC_FORM_STATE } from "@/lib/academic/action-state";
import { can, type Permission } from "@/lib/auth/permissions";
import { USER_ROLES } from "@/lib/auth/roles";
import type { UserRole } from "@/lib/db/schema";
import { changeAdminPasswordAction } from "@/lib/schools/management-actions";

const SCHOOL_ID = "00000000-0000-4000-8000-000000000001";

function formData(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }
  return data;
}

function actor(role: UserRole, isGuest = false) {
  return {
    id: `${role}-1`,
    name: `${role} user`,
    email: `${role}@example.com`,
    username: role,
    role,
    schoolId: role === "super_admin" || isGuest ? null : SCHOOL_ID,
    isGuest,
  };
}

const adminPasswordPermissions: Permission[] = [
  "account.password.change_school_user",
  "account.password.change_admin",
  "account.password.change_self",
];

describe("password change authority", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hashPassword.mockResolvedValue("hashed-password");
  });

  it("keeps Admin school-password authority separate from Super Admin Admin-password authority", () => {
    expect(can(actor("admin"), "account.password.change_school_user")).toBe(
      true,
    );
    expect(can(actor("admin"), "account.password.change_admin")).toBe(false);
    expect(can(actor("admin"), "account.password.change_self")).toBe(false);

    expect(
      can(actor("super_admin"), "account.password.change_school_user"),
    ).toBe(true);
    expect(can(actor("super_admin"), "account.password.change_admin")).toBe(
      true,
    );
    expect(can(actor("super_admin"), "account.password.change_self")).toBe(
      false,
    );

    for (const role of [
      "accounts",
      "class_teacher",
      "teacher",
      "student",
      "parent",
    ] as const) {
      for (const permission of adminPasswordPermissions) {
        expect(can(actor(role), permission)).toBe(false);
      }
    }

    for (const permission of adminPasswordPermissions) {
      expect(can(actor("admin", true), permission)).toBe(false);
      expect(can(actor("super_admin", true), permission)).toBe(false);
    }
  });

  it.each([
    ["admin", actor("admin")],
    ["teacher", actor("teacher")],
    ["student", actor("student")],
    ["parent", actor("parent")],
    ["guest", actor("admin", true)],
  ])("blocks %s from changing an Administrator password", async (_label, user) => {
    requireUser.mockResolvedValueOnce(user);

    await expect(
      changeAdminPasswordAction(
        INITIAL_ACADEMIC_FORM_STATE,
        formData({
          userId: "11111111-1111-4111-8111-111111111111",
          password: "NewPassword1",
          confirmPassword: "NewPassword1",
        }),
      ),
    ).rejects.toThrow(/Only Super Admin/);

    expect(dbTransaction).not.toHaveBeenCalled();
    expect(hashPassword).not.toHaveBeenCalled();
  });

  it("lets Super Admin reach the Admin-password action validation path", async () => {
    requireUser.mockResolvedValueOnce(actor("super_admin"));

    const result = await changeAdminPasswordAction(
      INITIAL_ACADEMIC_FORM_STATE,
      formData({
        userId: "not-a-uuid",
        password: "short",
        confirmPassword: "different",
      }),
    );

    expect(result.status).toBe("error");
    expect(result.fieldErrors?.userId).toBeTruthy();
    expect(result.fieldErrors?.password).toBeTruthy();
    expect(result.fieldErrors?.confirmPassword).toBeTruthy();
    expect(dbTransaction).not.toHaveBeenCalled();
    expect(hashPassword).not.toHaveBeenCalled();
  });

  it("keeps self-service password changes disabled for every role", async () => {
    for (const role of USER_ROLES) {
      requireUser.mockResolvedValueOnce(actor(role));

      const result = await changePasswordAction(
        { status: "idle" },
        formData({
          currentPassword: "OldPassword1",
          newPassword: "NewPassword1",
          confirmPassword: "NewPassword1",
        }),
      );

      expect(result.status).toBe("error");
      expect(result.message).toMatch(
        /Self-service password changes are disabled/,
      );
    }

    requireUser.mockResolvedValueOnce(actor("admin", true));

    const guestResult = await changePasswordAction(
      { status: "idle" },
      formData({
        currentPassword: "OldPassword1",
        newPassword: "NewPassword1",
        confirmPassword: "NewPassword1",
      }),
    );

    expect(guestResult.status).toBe("error");
    expect(guestResult.message).toMatch(/Guest preview mode is read-only/);
    expect(dbTransaction).not.toHaveBeenCalled();
    expect(hashPassword).not.toHaveBeenCalled();
  });
});
