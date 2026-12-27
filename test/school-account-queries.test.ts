import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dbSelect = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { select: dbSelect },
}));

import { users } from "@/lib/db/schema";
import { getSchoolAccounts } from "@/lib/schools/account-queries";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const dialect = new PgDialect();

function paramsOf(condition: unknown): unknown[] {
  return dialect.sqlToQuery(
    condition as Parameters<PgDialect["sqlToQuery"]>[0],
  ).params;
}

describe("school account queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns an empty list for an invalid school id without querying", async () => {
    await expect(getSchoolAccounts("not-a-uuid")).resolves.toEqual([]);
    expect(dbSelect).not.toHaveBeenCalled();
  });

  it("queries school-scoped non-super-admin accounts and serializes timestamps", async () => {
    const where = vi.fn().mockReturnValue({
      orderBy: vi.fn().mockResolvedValue([
        {
          id: "user-1",
          name: "School Admin",
          username: "admin",
          email: "admin@school.example",
          role: "admin",
          isActive: true,
          createdAt: new Date("2026-01-01T00:00:00.000Z"),
          updatedAt: new Date("2026-01-02T00:00:00.000Z"),
        },
      ]),
    });
    dbSelect.mockReturnValue({
      from: vi.fn().mockReturnValue({ where }),
    });

    const result = await getSchoolAccounts(SCHOOL_ID);

    expect(dbSelect).toHaveBeenCalledWith(
      expect.objectContaining({
        id: users.id,
        username: users.username,
        role: users.role,
      }),
    );
    expect(paramsOf(where.mock.calls[0]?.[0])).toEqual(
      expect.arrayContaining([SCHOOL_ID, "super_admin"]),
    );
    expect(result).toEqual([
      {
        id: "user-1",
        name: "School Admin",
        username: "admin",
        email: "admin@school.example",
        role: "admin",
        isActive: true,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-02T00:00:00.000Z",
      },
    ]);
  });
});
