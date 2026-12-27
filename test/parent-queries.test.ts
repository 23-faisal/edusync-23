import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dbSelect = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { select: dbSelect },
}));

import {
  getParentsWithDetails,
  getUnlinkedStudentsForParentLink,
} from "@/lib/parents/queries";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const dialect = new PgDialect();

function paramsOf(condition: unknown): unknown[] {
  return dialect.sqlToQuery(
    condition as Parameters<PgDialect["sqlToQuery"]>[0],
  ).params;
}

describe("parent queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns an empty list for an invalid school id without querying", async () => {
    await expect(getParentsWithDetails("not-a-uuid")).resolves.toEqual([]);
    expect(dbSelect).not.toHaveBeenCalled();
  });

  it("returns unlinked students for parent linking scoped to the active school", async () => {
    await expect(
      getUnlinkedStudentsForParentLink("not-a-uuid"),
    ).resolves.toEqual([]);
    expect(dbSelect).not.toHaveBeenCalled();

    const orderBy = vi.fn().mockResolvedValue([
      {
        id: "student-1",
        name: "Sara Khan",
        admissionNumber: "ADM-2026-0001",
        className: "Grade 1",
        sectionName: "A",
      },
    ]);
    const where = vi.fn().mockReturnValue({ orderBy });
    const thirdLeftJoin = vi.fn().mockReturnValue({ where });
    const secondLeftJoin = vi.fn().mockReturnValue({
      leftJoin: thirdLeftJoin,
    });
    const firstLeftJoin = vi.fn().mockReturnValue({
      leftJoin: secondLeftJoin,
    });
    const innerJoin = vi.fn().mockReturnValue({
      leftJoin: firstLeftJoin,
    });
    dbSelect.mockReturnValue({
      from: vi.fn().mockReturnValue({ innerJoin }),
    });

    const result = await getUnlinkedStudentsForParentLink(SCHOOL_ID);

    expect(result).toEqual([
      {
        id: "student-1",
        name: "Sara Khan",
        admissionNumber: "ADM-2026-0001",
        className: "Grade 1",
        sectionName: "A",
      },
    ]);
    expect(paramsOf(where.mock.calls[0]?.[0])).toContain(SCHOOL_ID);
    expect(paramsOf(where.mock.calls[0]?.[0])).not.toContain(OTHER_SCHOOL_ID);
    expect(paramsOf(innerJoin.mock.calls[0]?.[1])).toContain(SCHOOL_ID);
    expect(paramsOf(thirdLeftJoin.mock.calls[0]?.[1])).toContain(SCHOOL_ID);
  });

  it("returns an empty list when the school has no parents", async () => {
    const orderBy = vi.fn().mockResolvedValue([]);
    const where = vi.fn().mockReturnValue({ orderBy });
    const innerJoin = vi.fn().mockReturnValue({ where });
    dbSelect.mockReturnValue({
      from: vi.fn().mockReturnValue({ innerJoin }),
    });

    await expect(getParentsWithDetails(SCHOOL_ID)).resolves.toEqual([]);
    expect(dbSelect).toHaveBeenCalledTimes(1);
    expect(paramsOf(where.mock.calls[0]?.[0])).toContain(SCHOOL_ID);
  });

  it("queries school-scoped parents and groups linked children", async () => {
    const parentWhere = vi.fn().mockReturnValue({
      orderBy: vi.fn().mockResolvedValue([
        {
          id: "parent-1",
          userId: "user-1",
          name: "Amina Khan",
          username: "parent.amina.khan.abc12345",
          email: "parent.amina.khan.abc12345@edusync23.parents.edusync23.local",
          userIsActive: true,
          phone: "+92 300 1234567",
          occupation: "Engineer",
          address: "12 School Street",
          createdAt: new Date("2026-01-01T00:00:00.000Z"),
          updatedAt: new Date("2026-01-02T00:00:00.000Z"),
        },
        {
          id: "parent-2",
          userId: "user-2",
          name: "Bilal Ahmed",
          username: "parent.bilal.ahmed.def67890",
          email: "parent.bilal.ahmed.def67890@edusync23.parents.edusync23.local",
          userIsActive: true,
          phone: null,
          occupation: null,
          address: null,
          createdAt: new Date("2026-01-03T00:00:00.000Z"),
          updatedAt: new Date("2026-01-03T00:00:00.000Z"),
        },
      ]),
    });
    const parentInnerJoin = vi.fn().mockReturnValue({ where: parentWhere });

    const childWhere = vi.fn().mockReturnValue({
      orderBy: vi.fn().mockResolvedValue([
        {
          parentId: "parent-1",
          id: "student-1",
          name: "Sara Khan",
          admissionNumber: "ADM-2026-0001",
          relationship: "mother",
          isPrimary: true,
        },
        {
          parentId: "parent-1",
          id: "student-2",
          name: "Omar Khan",
          admissionNumber: "ADM-2026-0002",
          relationship: "mother",
          isPrimary: false,
        },
      ]),
    });
    const secondJoin = vi.fn().mockReturnValue({ where: childWhere });
    const firstJoin = vi.fn().mockReturnValue({ innerJoin: secondJoin });

    dbSelect
      .mockReturnValueOnce({
        from: vi.fn().mockReturnValue({ innerJoin: parentInnerJoin }),
      })
      .mockReturnValueOnce({
        from: vi.fn().mockReturnValue({ innerJoin: firstJoin }),
      });

    const result = await getParentsWithDetails(SCHOOL_ID);

    expect(paramsOf(parentWhere.mock.calls[0]?.[0])).toEqual(
      expect.arrayContaining([SCHOOL_ID]),
    );
    expect(paramsOf(parentWhere.mock.calls[0]?.[0])).not.toContain(
      OTHER_SCHOOL_ID,
    );
    expect(paramsOf(childWhere.mock.calls[0]?.[0])).toEqual(
      expect.arrayContaining([SCHOOL_ID]),
    );
    expect(paramsOf(childWhere.mock.calls[0]?.[0])).not.toContain(
      OTHER_SCHOOL_ID,
    );
    expect(paramsOf(parentInnerJoin.mock.calls[0]?.[1])).toContain(SCHOOL_ID);

    expect(result).toEqual([
      {
        id: "parent-1",
        userId: "user-1",
        name: "Amina Khan",
        username: "parent.amina.khan.abc12345",
        email: "parent.amina.khan.abc12345@edusync23.parents.edusync23.local",
        userIsActive: true,
        phone: "+92 300 1234567",
        occupation: "Engineer",
        address: "12 School Street",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-02T00:00:00.000Z",
        children: [
          {
            id: "student-1",
            name: "Sara Khan",
            admissionNumber: "ADM-2026-0001",
            relationship: "mother",
            isPrimary: true,
          },
          {
            id: "student-2",
            name: "Omar Khan",
            admissionNumber: "ADM-2026-0002",
            relationship: "mother",
            isPrimary: false,
          },
        ],
      },
      expect.objectContaining({
        id: "parent-2",
        children: [],
      }),
    ]);
  });
});
