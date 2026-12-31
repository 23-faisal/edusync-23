import { getTableName } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dbSelect = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { select: dbSelect },
}));

import { getFeeSetupWorkspace } from "@/lib/fees/queries";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";
const CATEGORY_ID = "33333333-3333-4333-8333-333333333333";
const SESSION_ID = "44444444-4444-4444-8444-444444444444";
const CLASS_ID = "55555555-5555-4555-8555-555555555555";

const dialect = new PgDialect();

function paramsOf(condition: unknown): unknown[] {
  return dialect.sqlToQuery(
    condition as Parameters<PgDialect["sqlToQuery"]>[0],
  ).params;
}

type QueryRecord = {
  fromTable: string | null;
  joinTables: string[];
  joinConditions: unknown[];
  conditions: unknown[];
  orderByCalls: number;
};

function conditionParams(record: QueryRecord): unknown[] {
  return [...record.joinConditions, ...record.conditions].flatMap(
    (condition) => paramsOf(condition),
  );
}

function setupSelects(results: unknown[][]) {
  const queue = [...results];
  const records: QueryRecord[] = [];

  dbSelect.mockImplementation(() => {
    const record: QueryRecord = {
      fromTable: null,
      joinTables: [],
      joinConditions: [],
      conditions: [],
      orderByCalls: 0,
    };
    records.push(record);
    const rows = queue.shift() ?? [];
    const resolved = Promise.resolve(rows);

    const chain: Record<string, unknown> = {};
    chain.from = vi.fn((table: Parameters<typeof getTableName>[0]) => {
      record.fromTable = getTableName(table);
      return chain;
    });
    const addJoin = vi.fn(
      (table: Parameters<typeof getTableName>[0], condition?: unknown) => {
        record.joinTables.push(getTableName(table));
        if (condition) {
          record.joinConditions.push(condition);
        }
        return chain;
      },
    );
    chain.innerJoin = addJoin;
    chain.leftJoin = addJoin;
    chain.where = vi.fn((condition?: unknown) => {
      if (condition) {
        record.conditions.push(condition);
      }
      return chain;
    });
    chain.orderBy = vi.fn(() => {
      record.orderByCalls += 1;
      return resolved;
    });
    chain.then = resolved.then.bind(resolved);

    return chain;
  });

  return records;
}

function categoryRow(overrides: Record<string, unknown> = {}) {
  return {
    id: CATEGORY_ID,
    name: "Monthly Fee",
    description: "Recurring monthly tuition fee.",
    isActive: true,
    ...overrides,
  };
}

function structureRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "structure-1",
    categoryId: CATEGORY_ID,
    categoryName: "Monthly Fee",
    academicSessionId: SESSION_ID,
    academicSessionName: "2026-2027",
    classId: CLASS_ID,
    className: "Grade 1",
    name: "Grade 1 Monthly Tuition",
    amount: 1200,
    frequency: "monthly",
    dueDate: "2026-10-10",
    isActive: true,
    ...overrides,
  };
}

describe("fee setup queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects invalid school identifiers without querying the database", async () => {
    await expect(getFeeSetupWorkspace("not-a-school")).resolves.toEqual({
      categories: [],
      structures: [],
      sessions: [],
      classes: [],
    });
    expect(dbSelect).not.toHaveBeenCalled();
  });

  it("returns school-scoped categories, structures, sessions, and classes", async () => {
    const records = setupSelects([
      [
        categoryRow(),
        categoryRow({
          id: "category-2",
          name: "Other Fee",
          description: null,
          isActive: false,
        }),
      ],
      [
        structureRow(),
        structureRow({
          id: "structure-2",
          categoryId: "category-2",
          categoryName: "Other Fee",
          classId: null,
          className: null,
          name: "School-wide Activity Charge",
          amount: 250,
          frequency: "one_time",
          dueDate: null,
          isActive: false,
        }),
      ],
      [{ id: SESSION_ID, name: "2026-2027", isActive: true }],
      [
        {
          id: CLASS_ID,
          name: "Grade 1",
          academicSessionId: SESSION_ID,
          academicSessionName: "2026-2027",
        },
      ],
    ]);

    const workspace = await getFeeSetupWorkspace(SCHOOL_ID);

    expect(workspace.categories).toEqual([
      {
        id: CATEGORY_ID,
        name: "Monthly Fee",
        description: "Recurring monthly tuition fee.",
        isActive: true,
        structureCount: 1,
      },
      {
        id: "category-2",
        name: "Other Fee",
        description: null,
        isActive: false,
        structureCount: 1,
      },
    ]);
    expect(workspace.structures).toHaveLength(2);
    expect(workspace.structures[1]).toMatchObject({
      classId: null,
      className: null,
      frequency: "one_time",
      dueDate: null,
    });
    expect(workspace.sessions).toEqual([
      { id: SESSION_ID, name: "2026-2027", isActive: true },
    ]);
    expect(workspace.classes).toEqual([
      {
        id: CLASS_ID,
        name: "Grade 1",
        academicSessionId: SESSION_ID,
        academicSessionName: "2026-2027",
      },
    ]);
    expect(records).toHaveLength(4);

    expect(records[0]?.fromTable).toBe("fee_categories");
    expect(records[0]?.orderByCalls).toBe(1);
    expect(conditionParams(records[0]!)).toContain(SCHOOL_ID);
    expect(conditionParams(records[0]!)).not.toContain(OTHER_SCHOOL_ID);

    expect(records[1]?.fromTable).toBe("fee_structures");
    expect(records[1]?.joinTables).toEqual([
      "fee_categories",
      "academic_sessions",
      "classes",
    ]);
    expect(records[1]?.orderByCalls).toBe(1);
    expect(conditionParams(records[1]!)).toContain(SCHOOL_ID);
    expect(conditionParams(records[1]!)).not.toContain(OTHER_SCHOOL_ID);
    expect(
      records[1]?.joinConditions.flatMap((condition) => paramsOf(condition)),
    ).toEqual([SCHOOL_ID, SCHOOL_ID, SCHOOL_ID]);

    expect(records[2]?.fromTable).toBe("academic_sessions");
    expect(records[2]?.orderByCalls).toBe(1);
    expect(conditionParams(records[2]!)).toContain(SCHOOL_ID);
    expect(conditionParams(records[2]!)).not.toContain(OTHER_SCHOOL_ID);

    expect(records[3]?.fromTable).toBe("classes");
    expect(records[3]?.joinTables).toEqual(["academic_sessions"]);
    expect(records[3]?.orderByCalls).toBe(1);
    expect(conditionParams(records[3]!)).toContain(SCHOOL_ID);
    expect(conditionParams(records[3]!)).not.toContain(OTHER_SCHOOL_ID);
    expect(
      records[3]?.joinConditions.flatMap((condition) => paramsOf(condition)),
    ).toEqual([SCHOOL_ID]);
  });

  it("returns zero structure counts when a school has no fee structures", async () => {
    setupSelects([
      [categoryRow()],
      [],
      [{ id: SESSION_ID, name: "2026-2027", isActive: true }],
      [],
    ]);

    const workspace = await getFeeSetupWorkspace(SCHOOL_ID);

    expect(workspace.categories).toEqual([
      {
        id: CATEGORY_ID,
        name: "Monthly Fee",
        description: "Recurring monthly tuition fee.",
        isActive: true,
        structureCount: 0,
      },
    ]);
    expect(workspace.structures).toEqual([]);
    expect(workspace.classes).toEqual([]);
  });
});
