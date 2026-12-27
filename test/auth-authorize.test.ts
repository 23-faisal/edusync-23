import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dbSelect = vi.hoisted(() => vi.fn());
const verifyPassword = vi.hoisted(() => vi.fn());
const mockConditions: unknown[] = [];
const queryQueue: unknown[][] = [];

vi.mock("@/lib/db", () => ({
  db: { select: dbSelect },
}));

vi.mock("@/lib/auth/password", () => ({
  verifyPassword,
}));

import { authorizeCredentials } from "@/lib/auth/authorize";
import type { UserRole } from "@/lib/db/schema";

const SCHOOL_A = "00000000-0000-4000-8000-000000000001";
const SCHOOL_B = "00000000-0000-4000-8000-000000000002";

const dialect = new PgDialect();

function paramsOf(condition: unknown): unknown[] {
  return dialect.sqlToQuery(
    condition as Parameters<PgDialect["sqlToQuery"]>[0],
  ).params;
}

function userRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "user-1",
    schoolId: SCHOOL_A,
    username: "student",
    name: "Student One",
    email: "student@school.example",
    emailVerified: null,
    image: null,
    passwordHash: "stored-password-hash",
    role: "student" as UserRole,
    isActive: true,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

function queueQueries(...results: unknown[][]) {
  queryQueue.push(...results);
}

function mockDb() {
  dbSelect.mockImplementation(() => ({
    from: () => ({
      where: (condition: unknown) => {
        mockConditions.push(condition);
        return {
          limit: () => Promise.resolve(queryQueue.shift() ?? []),
        };
      },
    }),
  }));
}

describe("credentials authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockConditions.length = 0;
    queryQueue.length = 0;
    mockDb();
    verifyPassword.mockResolvedValue(true);
  });

  it("resolves the same username inside each school's School ID scope", async () => {
    const schoolAUser = userRow({
      id: "student-a",
      schoolId: SCHOOL_A,
      username: "student",
      email: "student@a.example",
      passwordHash: "hash-a",
    });
    const schoolBUser = userRow({
      id: "student-b",
      schoolId: SCHOOL_B,
      username: "student",
      email: "student@b.example",
      passwordHash: "hash-b",
    });

    queueQueries(
      [{ id: SCHOOL_A }],
      [schoolAUser],
      [{ id: SCHOOL_B }],
      [schoolBUser],
    );

    await expect(
      authorizeCredentials({
        schoolId: " school-a ",
        username: " STUDENT ",
        password: "Secret123!",
      }),
    ).resolves.toMatchObject({
      id: "student-a",
      role: "student",
      schoolId: SCHOOL_A,
      username: "student",
    });

    await expect(
      authorizeCredentials({
        schoolId: "school-b",
        username: "student",
        password: "Secret123!",
      }),
    ).resolves.toMatchObject({
      id: "student-b",
      role: "student",
      schoolId: SCHOOL_B,
      username: "student",
    });

    expect(mockConditions).toHaveLength(4);
    expect(paramsOf(mockConditions[0])).toEqual(
      expect.arrayContaining(["SCHOOL-A", "active"]),
    );
    expect(paramsOf(mockConditions[1])).toEqual(
      expect.arrayContaining([SCHOOL_A, "student", "super_admin"]),
    );
    expect(paramsOf(mockConditions[2])).toEqual(
      expect.arrayContaining(["SCHOOL-B", "active"]),
    );
    expect(paramsOf(mockConditions[3])).toEqual(
      expect.arrayContaining([SCHOOL_B, "student", "super_admin"]),
    );
    expect(verifyPassword).toHaveBeenNthCalledWith(
      1,
      "Secret123!",
      "hash-a",
    );
    expect(verifyPassword).toHaveBeenNthCalledWith(
      2,
      "Secret123!",
      "hash-b",
    );
  });

  it("rejects unknown or inactive schools before looking up users", async () => {
    queueQueries([]);

    await expect(
      authorizeCredentials({
        schoolId: "inactive-school",
        username: "student",
        password: "Secret123!",
      }),
    ).resolves.toBeNull();

    expect(dbSelect).toHaveBeenCalledTimes(1);
    expect(paramsOf(mockConditions[0])).toEqual(
      expect.arrayContaining(["INACTIVE-SCHOOL", "active"]),
    );
    expect(verifyPassword).not.toHaveBeenCalled();
  });

  it("does not let a cross-school username lookup escape the selected school", async () => {
    queueQueries([{ id: SCHOOL_A }], []);

    await expect(
      authorizeCredentials({
        schoolId: "school-a",
        username: "student-from-school-b",
        password: "Secret123!",
      }),
    ).resolves.toBeNull();

    expect(paramsOf(mockConditions[1])).toEqual(
      expect.arrayContaining([SCHOOL_A, "student-from-school-b"]),
    );
    expect(paramsOf(mockConditions[1])).not.toContain(SCHOOL_B);
    expect(verifyPassword).not.toHaveBeenCalled();
  });

  it("authenticates the platform School ID only as a global super admin", async () => {
    const superAdmin = userRow({
      id: "super-1",
      schoolId: null,
      username: "super@platform.example",
      email: "super@platform.example",
      role: "super_admin",
      passwordHash: "super-hash",
    });
    queueQueries([superAdmin]);

    await expect(
      authorizeCredentials({
        schoolId: " platform ",
        username: " SUPER@PLATFORM.EXAMPLE ",
        password: "SuperSecret1!",
      }),
    ).resolves.toMatchObject({
      id: "super-1",
      role: "super_admin",
      schoolId: null,
    });

    expect(dbSelect).toHaveBeenCalledTimes(1);
    expect(paramsOf(mockConditions[0])).toEqual(
      expect.arrayContaining(["super@platform.example", "super_admin"]),
    );

    queryQueue.push([]);
    await expect(
      authorizeCredentials({
        schoolId: "platform",
        username: "school-student",
        password: "Secret123!",
      }),
    ).resolves.toBeNull();
    expect(paramsOf(mockConditions[1])).toEqual(
      expect.arrayContaining(["school-student", "super_admin"]),
    );
  });

  it("rejects invalid credentials input without querying the database", async () => {
    await expect(
      authorizeCredentials({
        schoolId: "",
        username: "",
        password: "",
      }),
    ).resolves.toBeNull();
    await expect(authorizeCredentials(undefined)).resolves.toBeNull();

    expect(dbSelect).not.toHaveBeenCalled();
    expect(verifyPassword).not.toHaveBeenCalled();
  });

  it.each([
    ["inactive", { isActive: false }],
    ["passwordless", { passwordHash: null }],
  ])("rejects %s accounts before verifying a password", async (_label, overrides) => {
    queueQueries([{ id: SCHOOL_A }], [userRow(overrides)]);

    await expect(
      authorizeCredentials({
        schoolId: "school-a",
        username: "student",
        password: "Secret123!",
      }),
    ).resolves.toBeNull();

    expect(verifyPassword).not.toHaveBeenCalled();
  });

  it("rejects a wrong password and does not leak user details", async () => {
    queueQueries([{ id: SCHOOL_A }], [userRow()]);
    verifyPassword.mockResolvedValueOnce(false);

    await expect(
      authorizeCredentials({
        schoolId: "school-a",
        username: "student",
        password: "WrongPassword1",
      }),
    ).resolves.toBeNull();
  });
});
