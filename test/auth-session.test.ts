import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

import { auth } from "@/auth";
import {
  isRoleAllowed,
  requireRole,
  requireUser,
} from "@/lib/auth/session";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

const mockedAuth = vi.mocked(auth) as unknown as Mock;

function sessionFor(role: "admin" | "teacher" | "student" | "parent") {
  return {
    user: {
      id: "user-1",
      name: "Test User",
      email: "test@example.com",
      role,
    },
    expires: "2099-01-01T00:00:00.000Z",
  };
}

describe("auth session helpers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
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

  it("checks single and multiple allowed roles", () => {
    expect(isRoleAllowed("parent", "parent")).toBe(true);
    expect(isRoleAllowed("parent", ["admin", "teacher"])).toBe(false);
  });
});
