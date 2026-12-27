import { beforeEach, describe, expect, it, vi } from "vitest";

const requireUser = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/session", () => ({
  requireUser,
}));

import {
  SUPER_ADMIN_ONLY_MESSAGE,
  requireSuperAdmin,
} from "@/lib/schools/guards";

describe("super admin guard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the authenticated super admin", async () => {
    const actor = {
      id: "super-1",
      role: "super_admin",
      schoolId: null,
      isGuest: false,
    };
    requireUser.mockResolvedValueOnce(actor);

    await expect(requireSuperAdmin()).resolves.toBe(actor);
  });

  it.each([
    { id: "admin-1", role: "admin", schoolId: "school-1" },
    { id: "accounts-1", role: "accounts", schoolId: "school-1" },
    { id: "teacher-1", role: "teacher", schoolId: "school-1" },
    { id: "guest-1", role: "admin", schoolId: null, isGuest: true },
  ])("rejects non-super-admin actor %o", async (actor) => {
    requireUser.mockResolvedValueOnce(actor);

    await expect(requireSuperAdmin()).rejects.toThrow(
      SUPER_ADMIN_ONLY_MESSAGE,
    );
  });

  it("rejects a super admin when the specific permission is not granted", async () => {
    requireUser.mockResolvedValueOnce({
      id: "super-1",
      role: "super_admin",
      schoolId: null,
      isGuest: false,
    });

    await expect(requireSuperAdmin("history.delete")).rejects.toThrow(
      SUPER_ADMIN_ONLY_MESSAGE,
    );
  });

  it("allows a super admin to invoke the Admin password permission", async () => {
    const actor = {
      id: "super-1",
      role: "super_admin",
      schoolId: null,
      isGuest: false,
    };
    requireUser.mockResolvedValueOnce(actor);

    await expect(
      requireSuperAdmin("account.password.change_admin"),
    ).resolves.toBe(actor);
  });

  it("rejects unauthenticated callers", async () => {
    requireUser.mockRejectedValueOnce(new Error("NEXT_REDIRECT:/sign-in"));

    await expect(requireSuperAdmin()).rejects.toThrow(
      "NEXT_REDIRECT:/sign-in",
    );
  });
});
