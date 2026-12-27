import { beforeEach, describe, expect, it, vi } from "vitest";

import { PermissionDeniedError } from "@/lib/auth/permissions";

const requireUser = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/session", () => ({
  requireUser,
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

import {
  requirePermission,
  requirePermissionOrThrow,
} from "@/lib/auth/guards";

describe("permission guards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns a user whose role has the permission", async () => {
    const actor = { id: "super-1", role: "super_admin", schoolId: null };
    requireUser.mockResolvedValueOnce(actor);

    await expect(
      requirePermission("platform.schools.view"),
    ).resolves.toBe(actor);
  });

  it("redirects denied page requests to the role dashboard", async () => {
    requireUser.mockResolvedValueOnce({
      id: "admin-1",
      role: "admin",
      schoolId: "school-1",
    });

    await expect(
      requirePermission("platform.schools.view"),
    ).rejects.toThrow("NEXT_REDIRECT:/admin");
  });

  it("throws a PermissionDeniedError for denied actions", async () => {
    requireUser.mockResolvedValueOnce({
      id: "admin-1",
      role: "admin",
      schoolId: "school-1",
    });

    await expect(
      requirePermissionOrThrow("platform.schools.manage"),
    ).rejects.toBeInstanceOf(PermissionDeniedError);
  });

  it("allows read-only permissions for guest preview and denies mutations", async () => {
    const guest = {
      id: "guest-user",
      role: "admin",
      schoolId: null,
      isGuest: true,
    };
    requireUser.mockResolvedValueOnce(guest);

    await expect(
      requirePermission("account.profile.view"),
    ).resolves.toBe(guest);

    requireUser.mockResolvedValueOnce(guest);

    await expect(
      requirePermission("academic.manage"),
    ).rejects.toThrow("NEXT_REDIRECT:/admin");

    requireUser.mockResolvedValueOnce(guest);

    await expect(
      requirePermissionOrThrow("academic.manage"),
    ).rejects.toBeInstanceOf(PermissionDeniedError);
  });
});
