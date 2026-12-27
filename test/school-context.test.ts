import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PermissionDeniedError } from "@/lib/auth/permissions";
import {
  getOptionalSchoolContext,
  requireSchoolActionContext,
  requireSchoolContext,
  requireSchoolPermissionActionContext,
  requireSchoolPermissionContext,
  requireSchoolRoleContext,
} from "@/lib/schools/context";
import { ACTIVE_SCHOOL_COOKIE_NAME } from "@/lib/schools/constants";
import { SCHOOL_ACCESS_ERROR_CODES } from "@/lib/schools/access";

const mockedGetOptionalUser = vi.hoisted(() => vi.fn());
const mockedRequireUser = vi.hoisted(() => vi.fn());
const dbSelect = vi.hoisted(() => vi.fn());
const mockCookieStore = vi.hoisted(() => ({
  get: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({
  getOptionalUser: mockedGetOptionalUser,
  isRoleAllowed: (
    role: string,
    allowed: string | readonly string[],
  ) => role === allowed || (Array.isArray(allowed) && allowed.includes(role)),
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

const SCHOOL_A = "00000000-0000-4000-8000-000000000001";
const SCHOOL_B = "00000000-0000-4000-8000-000000000002";

const schoolA = {
  id: SCHOOL_A,
  code: "EDUSYNC23",
  name: "School A",
  status: "active",
};
const schoolB = {
  id: SCHOOL_B,
  code: "OTHER",
  name: "School B",
  status: "active",
};

const adminA = {
  id: "admin-a",
  name: "Admin A",
  email: "admin-a@example.com",
  username: "admin-a",
  role: "admin" as const,
  schoolId: SCHOOL_A,
};
const superAdmin = {
  id: "super-1",
  name: "Super Admin",
  email: "super@example.com",
  username: "super",
  role: "super_admin" as const,
  schoolId: null,
};
const teacherA = {
  id: "teacher-a",
  name: "Teacher A",
  email: "teacher-a@example.com",
  username: "teacher-a",
  role: "teacher" as const,
  schoolId: SCHOOL_A,
};
const guestUser = {
  id: "guest-user",
  name: "Guest User",
  email: "guest@edusync23.local",
  username: "guest",
  role: "admin" as const,
  schoolId: null,
  isGuest: true,
};

const dialect = new PgDialect();

function paramsOf(condition: unknown): unknown[] {
  return dialect.sqlToQuery(
    condition as Parameters<PgDialect["sqlToQuery"]>[0],
  ).params;
}

function mockSchoolLookup(result: unknown[]) {
  const limit = vi.fn().mockResolvedValue(result);
  const where = vi.fn().mockReturnValue({ limit });
  const from = vi.fn().mockReturnValue({ where });
  dbSelect.mockReturnValue({ from });
  return { from, where, limit };
}

describe("school context helpers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCookieStore.get.mockReturnValue(undefined);
  });

  it("resolves the session school for a non-super-admin user", async () => {
    mockedRequireUser.mockResolvedValueOnce(adminA);
    mockSchoolLookup([schoolA]);

    const context = await requireSchoolContext();

    expect(context.schoolId).toBe(SCHOOL_A);
    expect(context.school).toBe(schoolA);
    expect(context.isSuperAdmin).toBe(false);
    expect(context.user).toBe(adminA);
    expect(context.scope.schoolId).toBe(SCHOOL_A);
    expect(context.scope.isSuperAdmin).toBe(false);
    expect(mockCookieStore.get).not.toHaveBeenCalled();
  });

  it("denies non-super-admin cross-school and missing-membership access", async () => {
    mockedRequireUser.mockResolvedValueOnce(adminA);
    await expect(
      requireSchoolContext({ requestedSchoolId: SCHOOL_B }),
    ).rejects.toThrow("NEXT_REDIRECT:/access-denied");
    expect(dbSelect).not.toHaveBeenCalled();

    mockedRequireUser.mockResolvedValueOnce({
      ...adminA,
      schoolId: null,
    });
    await expect(requireSchoolContext()).rejects.toThrow(
      "NEXT_REDIRECT:/access-denied",
    );
  });

  it("redirects when the user's school is no longer active", async () => {
    mockedRequireUser.mockResolvedValueOnce(adminA);
    mockSchoolLookup([]);

    await expect(requireSchoolContext()).rejects.toThrow(
      "NEXT_REDIRECT:/access-denied",
    );
  });

  it("uses the active-school cookie for super admin", async () => {
    mockedRequireUser.mockResolvedValueOnce(superAdmin);
    mockCookieStore.get.mockReturnValueOnce({ value: SCHOOL_B });
    mockSchoolLookup([schoolB]);

    const context = await requireSchoolContext();

    expect(mockCookieStore.get).toHaveBeenCalledWith(ACTIVE_SCHOOL_COOKIE_NAME);
    expect(context.schoolId).toBe(SCHOOL_B);
    expect(context.school).toBe(schoolB);
    expect(context.isSuperAdmin).toBe(true);
    expect(context.scope.isSuperAdmin).toBe(true);
  });

  it("redirects super admin to choose a school when no valid active school exists", async () => {
    mockedRequireUser.mockResolvedValueOnce(superAdmin);
    await expect(requireSchoolContext()).rejects.toThrow(
      "NEXT_REDIRECT:/super-admin",
    );
    expect(dbSelect).not.toHaveBeenCalled();

    mockedRequireUser.mockResolvedValueOnce(superAdmin);
    mockCookieStore.get.mockReturnValueOnce({ value: "not-a-uuid" });
    await expect(requireSchoolContext()).rejects.toThrow(
      "NEXT_REDIRECT:/super-admin",
    );

    mockedRequireUser.mockResolvedValueOnce(superAdmin);
    mockCookieStore.get.mockReturnValueOnce({ value: SCHOOL_A });
    mockSchoolLookup([]);
    await expect(requireSchoolContext()).rejects.toThrow(
      "NEXT_REDIRECT:/super-admin",
    );
  });

  it("returns null from the optional helper when there is no usable context", async () => {
    mockedGetOptionalUser.mockResolvedValueOnce(null);
    await expect(getOptionalSchoolContext()).resolves.toBeNull();

    mockedGetOptionalUser.mockResolvedValueOnce(superAdmin);
    await expect(getOptionalSchoolContext()).resolves.toBeNull();

    mockedGetOptionalUser.mockResolvedValueOnce(adminA);
    mockSchoolLookup([schoolA]);
    const context = await getOptionalSchoolContext();
    expect(context?.schoolId).toBe(SCHOOL_A);
  });

  it("returns typed access errors for server actions", async () => {
    mockedGetOptionalUser.mockResolvedValueOnce(null);
    await expect(requireSchoolActionContext()).rejects.toMatchObject({
      code: SCHOOL_ACCESS_ERROR_CODES.UNAUTHENTICATED,
    });

    mockedGetOptionalUser.mockResolvedValueOnce(adminA);
    await expect(
      requireSchoolActionContext({ requestedSchoolId: SCHOOL_B }),
    ).rejects.toMatchObject({
      code: SCHOOL_ACCESS_ERROR_CODES.CROSS_SCHOOL_ACCESS,
    });

    mockedGetOptionalUser.mockResolvedValueOnce(superAdmin);
    await expect(requireSchoolActionContext()).rejects.toMatchObject({
      code: SCHOOL_ACCESS_ERROR_CODES.ACTIVE_SCHOOL_REQUIRED,
    });

    mockedGetOptionalUser.mockResolvedValueOnce(superAdmin);
    mockCookieStore.get.mockReturnValueOnce({ value: SCHOOL_A });
    mockSchoolLookup([]);
    await expect(requireSchoolActionContext()).rejects.toMatchObject({
      code: SCHOOL_ACCESS_ERROR_CODES.SCHOOL_NOT_FOUND,
    });

    mockedGetOptionalUser.mockResolvedValueOnce(superAdmin);
    mockCookieStore.get.mockReturnValueOnce({ value: SCHOOL_A });
    mockSchoolLookup([schoolA]);
    const context = await requireSchoolActionContext();
    expect(context.schoolId).toBe(SCHOOL_A);
  });
  it("scopes guest preview to the designated preview school", async () => {
    mockedRequireUser.mockResolvedValueOnce(guestUser);
    const lookup = mockSchoolLookup([schoolA]);

    const context = await requireSchoolContext({
      requestedSchoolId: SCHOOL_B,
    });

    expect(context.schoolId).toBe(SCHOOL_A);
    expect(context.school).toBe(schoolA);
    expect(context.isGuest).toBe(true);
    expect(context.isSuperAdmin).toBe(false);
    expect(mockCookieStore.get).not.toHaveBeenCalledWith(
      ACTIVE_SCHOOL_COOKIE_NAME,
    );
    expect(paramsOf(lookup.where.mock.calls[0]?.[0])).toEqual(
      expect.arrayContaining(["EDUSYNC23", "active"]),
    );
    expect(paramsOf(lookup.where.mock.calls[0]?.[0])).not.toContain(
      SCHOOL_A,
    );
  });

  it("resolves optional and action context for guest preview", async () => {
    mockedGetOptionalUser.mockResolvedValueOnce(guestUser);
    mockSchoolLookup([schoolA]);

    const optionalContext = await getOptionalSchoolContext();
    expect(optionalContext?.schoolId).toBe(SCHOOL_A);
    expect(optionalContext?.isGuest).toBe(true);

    mockedGetOptionalUser.mockResolvedValueOnce(guestUser);
    mockSchoolLookup([schoolA]);

    const actionContext = await requireSchoolActionContext();
    expect(actionContext.schoolId).toBe(SCHOOL_A);
    expect(actionContext.isGuest).toBe(true);
  });

  it("denies guest preview when the designated preview school is unavailable", async () => {
    mockedRequireUser.mockResolvedValueOnce(guestUser);
    mockSchoolLookup([]);

    await expect(requireSchoolContext()).rejects.toThrow(
      "NEXT_REDIRECT:/access-denied",
    );

    mockedGetOptionalUser.mockResolvedValueOnce(guestUser);
    mockSchoolLookup([]);

    await expect(requireSchoolActionContext()).rejects.toMatchObject({
      code: SCHOOL_ACCESS_ERROR_CODES.SCHOOL_NOT_FOUND,
    });
  });

  it("requires both an active school and an allowed role for page contexts", async () => {
    mockedRequireUser.mockResolvedValueOnce(adminA);
    mockSchoolLookup([schoolA]);

    await expect(
      requireSchoolRoleContext(["student", "parent"]),
    ).rejects.toThrow("NEXT_REDIRECT:/admin");

    mockedRequireUser.mockResolvedValueOnce(guestUser);
    mockSchoolLookup([schoolA]);

    const context = await requireSchoolRoleContext(["admin"]);
    expect(context.isGuest).toBe(true);
    expect(context.schoolId).toBe(SCHOOL_A);
  });

  it("enforces permission-based page guards using the active school", async () => {
    mockedRequireUser.mockResolvedValueOnce(adminA);
    mockSchoolLookup([schoolA]);

    const allowed = await requireSchoolPermissionContext("academic.manage");
    expect(allowed.schoolId).toBe(SCHOOL_A);

    mockedRequireUser.mockResolvedValueOnce(teacherA);
    mockSchoolLookup([schoolA]);

    await expect(
      requireSchoolPermissionContext("academic.manage"),
    ).rejects.toThrow("NEXT_REDIRECT:/teacher");
  });

  it("enforces permission-based action guards and keeps guest actions read-only", async () => {
    mockedGetOptionalUser.mockResolvedValueOnce(teacherA);
    mockSchoolLookup([schoolA]);

    await expect(
      requireSchoolPermissionActionContext("academic.manage"),
    ).rejects.toBeInstanceOf(PermissionDeniedError);

    mockedGetOptionalUser.mockResolvedValueOnce(guestUser);
    mockSchoolLookup([schoolA]);

    const readContext = await requireSchoolPermissionActionContext(
      "academic.view",
    );
    expect(readContext.isGuest).toBe(true);

    mockedGetOptionalUser.mockResolvedValueOnce(guestUser);
    mockSchoolLookup([schoolA]);

    await expect(
      requireSchoolPermissionActionContext("academic.manage"),
    ).rejects.toBeInstanceOf(PermissionDeniedError);
  });

});
