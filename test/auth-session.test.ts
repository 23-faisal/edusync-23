import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

import { auth } from "@/auth";
import { GUEST_COOKIE_NAME } from "@/lib/auth/guest";
import {
  getOptionalUser,
  isRoleAllowed,
  requireRole,
  requireUser,
} from "@/lib/auth/session";
import type { UserRole } from "@/lib/db/schema/auth";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

const mockCookieStore = {
  get: vi.fn(),
};

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => mockCookieStore),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

const mockedAuth = vi.mocked(auth) as unknown as Mock;

function sessionFor(role: UserRole) {
  return {
    user: {
      id: "user-1",
      name: "Test User",
      email: "test@example.com",
      role,
      username: "test.user",
      schoolId:
        role === "super_admin" ? null : "00000000-0000-4000-8000-000000000001",
    },
    expires: "2099-01-01T00:00:00.000Z",
  };
}

describe("auth session helpers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCookieStore.get.mockReturnValue(undefined);
  });

  it("redirects unauthenticated users to sign-in", async () => {
    mockedAuth.mockResolvedValueOnce(null);

    await expect(requireUser()).rejects.toThrow("NEXT_REDIRECT:/sign-in");
  });

  it("returns the authenticated user", async () => {
    mockedAuth.mockResolvedValueOnce(sessionFor("teacher"));

    await expect(requireUser()).resolves.toMatchObject({
      id: "user-1",
      role: "teacher",
    });
  });

  it("allows users with permitted roles", async () => {
    mockedAuth.mockResolvedValueOnce(sessionFor("admin"));

    await expect(requireRole(["admin", "teacher"])).resolves.toMatchObject({
      role: "admin",
    });

    mockedAuth.mockResolvedValueOnce(sessionFor("admin"));

    await expect(requireRole("admin")).resolves.toMatchObject({
      role: "admin",
    });
  });

  it("redirects users to their dashboard when role is forbidden", async () => {
    mockedAuth.mockResolvedValueOnce(sessionFor("student"));

    await expect(requireRole(["admin", "teacher"])).rejects.toThrow(
      "NEXT_REDIRECT:/student",
    );
  });

  it("supports expanded roles in session checks", async () => {
    mockedAuth.mockResolvedValueOnce(sessionFor("class_teacher"));

    await expect(requireRole(["class_teacher", "teacher"])).resolves.toMatchObject(
      {
        role: "class_teacher",
      },
    );

    mockedAuth.mockResolvedValueOnce(sessionFor("super_admin"));

    await expect(requireRole("super_admin")).resolves.toMatchObject({
      role: "super_admin",
      schoolId: null,
    });
  });

  it("returns a guest preview user when the guest cookie is active", async () => {
    mockedAuth.mockResolvedValueOnce(null);
    mockCookieStore.get.mockReturnValueOnce({ value: "1" });

    await expect(requireUser()).resolves.toMatchObject({
      id: "guest-user",
      username: "guest",
      role: "admin",
      schoolId: null,
      isGuest: true,
    });
    expect(mockCookieStore.get).toHaveBeenCalledWith(GUEST_COOKIE_NAME);
  });

  it("returns null from getOptionalUser when neither session nor guest exists", async () => {
    mockedAuth.mockResolvedValueOnce(null);

    await expect(getOptionalUser()).resolves.toBeNull();
  });

  it("checks single and multiple allowed roles", () => {
    expect(isRoleAllowed("parent", "parent")).toBe(true);
    expect(isRoleAllowed("parent", ["admin", "teacher"])).toBe(false);
  });
});
