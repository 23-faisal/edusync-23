import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearActiveSchoolAction,
  setActiveSchoolAction,
} from "@/lib/schools/actions";
import {
  ACTIVE_SCHOOL_COOKIE_MAX_AGE,
  ACTIVE_SCHOOL_COOKIE_NAME,
} from "@/lib/schools/constants";

const mockedRequireUser = vi.hoisted(() => vi.fn());
const dbSelect = vi.hoisted(() => vi.fn());
const mockCookieStore = vi.hoisted(() => ({
  get: vi.fn(),
  set: vi.fn(),
  delete: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({
  requireUser: mockedRequireUser,
}));

vi.mock("@/lib/db", () => ({
  db: { select: dbSelect },
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => mockCookieStore),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

const SCHOOL_ID = "00000000-0000-4000-8000-000000000001";

function formData(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }
  return data;
}

function mockSchoolLookup(result: unknown[]) {
  const limit = vi.fn().mockResolvedValue(result);
  const where = vi.fn().mockReturnValue({ limit });
  const from = vi.fn().mockReturnValue({ where });
  dbSelect.mockReturnValue({ from });
  return { from, where, limit };
}

describe("active school actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects non-super-admin users", async () => {
    mockedRequireUser.mockResolvedValue({
      id: "admin-1",
      role: "admin",
      schoolId: SCHOOL_ID,
    });

    await expect(
      setActiveSchoolAction(formData({ schoolId: SCHOOL_ID })),
    ).rejects.toThrow(/Only Super Admin/);
    await expect(clearActiveSchoolAction()).rejects.toThrow(/Only Super Admin/);
    expect(dbSelect).not.toHaveBeenCalled();
    expect(mockCookieStore.set).not.toHaveBeenCalled();
  });

  it("rejects invalid or unavailable schools", async () => {
    mockedRequireUser.mockResolvedValue({
      id: "super-1",
      role: "super_admin",
      schoolId: null,
    });

    await expect(
      setActiveSchoolAction(formData({ schoolId: "not-a-uuid" })),
    ).rejects.toThrow(/valid school/);
    expect(dbSelect).not.toHaveBeenCalled();

    mockSchoolLookup([]);
    await expect(
      setActiveSchoolAction(
        formData({
          schoolId: SCHOOL_ID,
          returnTo: "/super-admin",
        }),
      ),
    ).rejects.toThrow(/not available/);
    expect(mockCookieStore.set).not.toHaveBeenCalled();
  });

  it("stores the active school cookie and returns to a safe path", async () => {
    mockedRequireUser.mockResolvedValueOnce({
      id: "super-1",
      role: "super_admin",
      schoolId: null,
    });
    mockSchoolLookup([{ id: SCHOOL_ID }]);

    await expect(
      setActiveSchoolAction(
        formData({
          schoolId: SCHOOL_ID,
          returnTo: "/lists/students?page=2",
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/lists/students?page=2");

    expect(mockCookieStore.set).toHaveBeenCalledWith(
      ACTIVE_SCHOOL_COOKIE_NAME,
      SCHOOL_ID,
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: ACTIVE_SCHOOL_COOKIE_MAX_AGE,
      }),
    );
  });

  it("falls back to the super admin dashboard for unsafe return paths", async () => {
    mockedRequireUser.mockResolvedValueOnce({
      id: "super-1",
      role: "super_admin",
      schoolId: null,
    });
    mockSchoolLookup([{ id: SCHOOL_ID }]);

    await expect(
      setActiveSchoolAction(
        formData({
          schoolId: SCHOOL_ID,
          returnTo: "https://evil.example/steal",
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/super-admin");
  });

  it("clears the active school cookie", async () => {
    mockedRequireUser.mockResolvedValueOnce({
      id: "super-1",
      role: "super_admin",
      schoolId: null,
    });

    await expect(clearActiveSchoolAction()).rejects.toThrow(
      "NEXT_REDIRECT:/super-admin",
    );
    expect(mockCookieStore.delete).toHaveBeenCalledWith(
      ACTIVE_SCHOOL_COOKIE_NAME,
    );
  });
});
